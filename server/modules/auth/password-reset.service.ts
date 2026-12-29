import { UserRole } from "@/lib/generated/prisma/enums";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/config";
import { localizePath } from "@/lib/i18n/paths";
import { AppError, TooManyRequestsError, ValidationError } from "@/server/core/errors";
import type { Mailer } from "@/server/core/mailer";
import { accountLocale } from "@/server/modules/users/language";
import type { UserRepository } from "@/server/modules/users/user.repository";
import type { PublicUser } from "@/server/modules/users/user.types";
import { digestsEqual, generateSessionToken, hashPassword, sha256 } from "./auth.crypto";
import type { AuthRepository } from "./auth.repository";
import type { ResetPasswordInput } from "./auth.types";
import { passwordResetEmail } from "./password-reset.emails";
import type { VerificationRepository } from "./verification.repository";

const TOKEN_TTL_MS = 30 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

const identifierFor = (userId: string) => `password-reset:${userId}`;

const INVALID_LINK = "This reset link is invalid or has expired — request a new one";

/**
 * Password reset by emailed link.
 *
 * The link carries `<userId>.<secret>`; only sha256(secret) is stored, in the
 * `verifications` table, so a database leak can't be turned into a reset.
 * A link works once, expires after 30 minutes, and a newer link replaces it.
 * Resetting signs the user out everywhere.
 */
export class PasswordResetService {
  constructor(
    private readonly verifications: VerificationRepository,
    private readonly users: UserRepository,
    private readonly auth: AuthRepository,
    private readonly mailer: Mailer,
  ) {}

  /**
   * Customer "forgot password" form. Tells the user plainly when no account
   * uses the email (a product decision: clearer for customers, at the cost of
   * revealing which emails have accounts — the per-IP rate limit slows down
   * bulk checking). `locale` is the language of the page, null when unknown.
   */
  async requestForCustomer(email: string, linkBase: string, locale: Locale | null = null) {
    const user = await this.users.findByEmail(email);
    if (!user) {
      throw new ValidationError("Invalid request", {
        fieldErrors: { email: ["This email doesn’t exist, check it or sign up"] },
      });
    }
    if (await this.inCooldown(user.id)) {
      throw new TooManyRequestsError("We just sent you a link, check your inbox or try again in a minute");
    }
    try {
      await this.send(user, linkBase, false, locale ?? accountLocale(user));
    } catch (err) {
      console.error("Password reset email failed:", (err as Error).message);
      throw new AppError(503, "EMAIL_NOT_SENT", "We couldn’t send the email right now — please try again in a moment");
    }
  }

  /**
   * Staff "forgot password" on the admin host. Always succeeds from the
   * caller's point of view, so it never reveals which emails are admins.
   */
  async requestForAdmin(email: string, linkBase: string) {
    const user = await this.users.findByEmail(email);
    if (!user || user.role !== UserRole.ADMIN) return;
    if (await this.inCooldown(user.id)) return;
    await this.send(user, linkBase, false, DEFAULT_LOCALE).catch((err) => {
      console.error("Password reset email failed:", (err as Error).message);
    });
  }

  /** An admin sends a customer a reset link; errors are reported to the admin. */
  async sendForUser(userId: string, linkBase: string) {
    const user = await this.users.findById(userId);
    if (!user) throw new ValidationError("This user no longer exists");
    if (await this.inCooldown(user.id)) {
      throw new TooManyRequestsError("A reset link was just sent — wait a minute before sending another");
    }
    try {
      // The admin panel is in English and its links have no language in them.
      await this.send(user, linkBase, true, user.role === UserRole.ADMIN ? DEFAULT_LOCALE : accountLocale(user));
    } catch (err) {
      console.error("Password reset email failed:", (err as Error).message);
      throw new AppError(503, "EMAIL_NOT_SENT", "We couldn’t send the email right now — please try again in a moment");
    }
    return { sentTo: user.email };
  }

  /** For the reset page: is this link still usable? (Doesn't consume it.) */
  async isValid(token: string) {
    return (await this.match(token)) !== null;
  }

  async reset({ token, password }: ResetPasswordInput): Promise<PublicUser> {
    const user = await this.match(token);
    if (!user) throw new ValidationError(INVALID_LINK);

    await this.auth.setPassword(user.id, user.email, await hashPassword(password));
    await this.verifications.deleteAll(identifierFor(user.id));
    await this.auth.deleteSessionsForUser(user.id);
    // Opening a link sent to the address proves the user owns it.
    return user.emailVerified ? user : this.users.update(user.id, { emailVerified: true });
  }

  private async send(user: PublicUser, linkBase: string, requestedByAdmin: boolean, locale: Locale) {
    const secret = generateSessionToken();
    await this.verifications.replace(
      identifierFor(user.id),
      { digest: sha256(secret), attempts: 0 },
      new Date(Date.now() + TOKEN_TTL_MS),
    );
    const page = `${linkBase.replace(/\/+$/, "")}${localizePath("/reset-password/", locale)}`;
    const link = `${page}?token=${encodeURIComponent(`${user.id}.${secret}`)}`;
    try {
      await this.mailer.send(
        await passwordResetEmail(user.email, link, { minutes: TOKEN_TTL_MS / 60_000, requestedByAdmin }, locale),
      );
    } catch (err) {
      // An unsent link must not block the next attempt through the cooldown.
      await this.verifications.deleteAll(identifierFor(user.id));
      throw err;
    }
  }

  private async inCooldown(userId: string) {
    const existing = await this.verifications.find(identifierFor(userId));
    return Boolean(existing && existing.createdAt.getTime() + RESEND_COOLDOWN_MS > Date.now());
  }

  private async match(token: string) {
    const dot = token.lastIndexOf(".");
    if (dot <= 0) return null;
    const userId = token.slice(0, dot);
    const secret = token.slice(dot + 1);

    const stored = await this.verifications.find(identifierFor(userId));
    if (!stored || stored.expiresAt <= new Date()) return null;
    if (!digestsEqual(sha256(secret), stored.code.digest)) return null;
    return this.users.findById(userId);
  }
}
