import type { Locale } from "@/lib/i18n/config";
import type { Mailer } from "@/server/core/mailer";
import { AppError, TooManyRequestsError, ValidationError } from "@/server/core/errors";
import { accountLocale } from "@/server/modules/users/language";
import type { UserRepository } from "@/server/modules/users/user.repository";
import type { PublicUser } from "@/server/modules/users/user.types";
import { digestsEqual, generateVerificationCode, sha256 } from "./auth.crypto";
import { verificationCodeEmail } from "./auth.emails";
import type { VerificationStatus } from "./auth.types";
import type { VerificationRepository } from "./verification.repository";

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

const identifierFor = (userId: string) => `email-verification:${userId}`;

export class EmailVerificationService {
  constructor(
    private readonly verifications: VerificationRepository,
    private readonly users: UserRepository,
    private readonly mailer: Mailer,
  ) {}

  async getStatus(user: PublicUser): Promise<VerificationStatus> {
    const existing = await this.verifications.find(identifierFor(user.id));
    const resendAt = existing && new Date(existing.createdAt.getTime() + RESEND_COOLDOWN_MS);
    return {
      email: user.email,
      resendAvailableAt: resendAt && resendAt > new Date() ? resendAt : null,
    };
  }

  /** `locale` is the language of the page asking, null when unknown. */
  async sendCode(user: PublicUser, locale: Locale | null = null): Promise<VerificationStatus> {
    if (user.emailVerified) throw new ValidationError("Your email is already verified");

    const { resendAvailableAt } = await this.getStatus(user);
    if (resendAvailableAt) {
      const seconds = Math.ceil((resendAvailableAt.getTime() - Date.now()) / 1000);
      throw new TooManyRequestsError(`You can request a new code in ${seconds}s`, seconds);
    }

    const code = generateVerificationCode();
    await this.verifications.replace(
      identifierFor(user.id),
      { digest: sha256(code), attempts: 0 },
      new Date(Date.now() + CODE_TTL_MS),
    );
    try {
      await this.mailer.send(await verificationCodeEmail(user.email, code, locale ?? accountLocale(user)));
    } catch (err) {
      // Drop the unsent code so the resend cooldown doesn't block a retry.
      await this.verifications.deleteAll(identifierFor(user.id));
      console.error("Verification email failed:", (err as Error).message);
      throw new AppError(
        503,
        "EMAIL_NOT_SENT",
        "We couldn’t send the verification email right now — please try again in a moment",
      );
    }

    return { email: user.email, resendAvailableAt: new Date(Date.now() + RESEND_COOLDOWN_MS) };
  }

  async verify(user: PublicUser, code: string): Promise<PublicUser> {
    if (user.emailVerified) return user;

    const identifier = identifierFor(user.id);
    const stored = await this.verifications.find(identifier);
    if (!stored || stored.expiresAt <= new Date()) {
      throw new ValidationError("This code has expired — request a new one");
    }

    if (!digestsEqual(sha256(code), stored.code.digest)) {
      const attempts = stored.code.attempts + 1;
      if (attempts >= MAX_ATTEMPTS) {
        await this.verifications.deleteAll(identifier);
        throw new ValidationError("Too many incorrect attempts — request a new code");
      }
      await this.verifications.updateCode(stored.id, { ...stored.code, attempts });
      throw new ValidationError("That code isn’t right — check it and try again");
    }

    await this.verifications.deleteAll(identifier);
    const verified = await this.users.update(user.id, { emailVerified: true });
    await this.users.claimGuestOrders(user.id, verified.email);
    return verified;
  }
}
