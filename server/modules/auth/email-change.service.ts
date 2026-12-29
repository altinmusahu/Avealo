import { Prisma } from "@/lib/generated/prisma/client";
import type { Locale } from "@/lib/i18n/config";
import { AppError, ConflictError, TooManyRequestsError, ValidationError } from "@/server/core/errors";
import type { Mailer } from "@/server/core/mailer";
import { accountLocale } from "@/server/modules/users/language";
import type { UserRepository } from "@/server/modules/users/user.repository";
import type { PublicUser } from "@/server/modules/users/user.types";
import { digestsEqual, generateVerificationCode, sha256 } from "./auth.crypto";
import { emailChangeCodeEmail, emailChangedNoticeEmail } from "./auth.emails";
import type { VerificationRepository } from "./verification.repository";

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

const identifierFor = (userId: string) => `email-change:${userId}`;

export type PendingEmailChange = { email: string; resendAvailableAt: Date | null };

/**
 * Moving an account to a new email address. The old address stays in use
 * until a code sent to the new one is entered, so the account is never left
 * on an unverified (or mistyped) address. The old address is told afterwards.
 */
export class EmailChangeService {
  constructor(
    private readonly verifications: VerificationRepository,
    private readonly users: UserRepository,
    private readonly mailer: Mailer,
  ) {}

  /** The change waiting for its code, if any. */
  async getPending(user: PublicUser): Promise<PendingEmailChange | null> {
    const stored = await this.verifications.find(identifierFor(user.id));
    if (!stored?.code.email || stored.expiresAt <= new Date()) return null;
    const resendAt = new Date(stored.createdAt.getTime() + RESEND_COOLDOWN_MS);
    return { email: stored.code.email, resendAvailableAt: resendAt > new Date() ? resendAt : null };
  }

  /** Sends a code to `email`; asking again (same or another address) replaces the earlier code. */
  async request(user: PublicUser, email: string, locale: Locale | null = null): Promise<PendingEmailChange> {
    if (!user.emailVerified) throw new ValidationError("Verify your current email first");
    if (email === user.email) {
      throw new ValidationError("This is already your email", { fieldErrors: { email: ["This is already your email"] } });
    }
    if (await this.users.findByEmail(email)) {
      throw new ConflictError("Another account already uses this email");
    }

    const pending = await this.getPending(user);
    if (pending?.resendAvailableAt) {
      const seconds = Math.ceil((pending.resendAvailableAt.getTime() - Date.now()) / 1000);
      throw new TooManyRequestsError(`You can request a new code in ${seconds}s`, seconds);
    }

    const code = generateVerificationCode();
    const identifier = identifierFor(user.id);
    await this.verifications.replace(identifier, { digest: sha256(code), attempts: 0, email }, new Date(Date.now() + CODE_TTL_MS));
    try {
      await this.mailer.send(await emailChangeCodeEmail(email, code, locale ?? accountLocale(user)));
    } catch (err) {
      // Drop the unsent code so the resend cooldown doesn't block a retry.
      await this.verifications.deleteAll(identifier);
      console.error("Email change code failed to send:", (err as Error).message);
      throw new AppError(503, "EMAIL_NOT_SENT", "We couldn’t send the code right now — please try again in a moment");
    }
    return { email, resendAvailableAt: new Date(Date.now() + RESEND_COOLDOWN_MS) };
  }

  /** Checks the code and moves the account to the new address. */
  async confirm(user: PublicUser, code: string, locale: Locale | null = null): Promise<PublicUser> {
    const identifier = identifierFor(user.id);
    const stored = await this.verifications.find(identifier);
    const email = stored?.code.email;
    if (!stored || !email || stored.expiresAt <= new Date()) {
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
    let updated: PublicUser;
    try {
      updated = await this.users.changeEmail(user.id, email);
    } catch (error) {
      // Someone signed up with this address after the code was sent.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictError("Another account already uses this email");
      }
      throw error;
    }

    await this.users.claimGuestOrders(user.id, email);
    try {
      await this.mailer.send(await emailChangedNoticeEmail(user.email, email, locale ?? accountLocale(user)));
    } catch (err) {
      // The change is done either way; a failed notice mustn't undo it.
      console.error("Email change notice failed to send:", (err as Error).message);
    }
    return updated;
  }

  async cancel(user: PublicUser) {
    await this.verifications.deleteAll(identifierFor(user.id));
  }
}
