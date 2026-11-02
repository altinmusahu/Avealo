import type { Mailer } from "@/server/core/mailer";
import { TooManyRequestsError, ValidationError } from "@/server/core/errors";
import type { UserRepository } from "@/server/modules/users/user.repository";
import type { PublicUser } from "@/server/modules/users/user.types";
import { digestsEqual, generateVerificationCode, sha256 } from "./auth.crypto";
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

  /** Emails a fresh code. Throws 429 inside the resend cooldown. */
  async sendCode(user: PublicUser): Promise<VerificationStatus> {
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
    await this.mailer.send({
      to: user.email,
      subject: `${code} is your Route66 verification code`,
      text: `Your Route66 verification code is ${code}.\n\nIt expires in 10 minutes. If you didn't create a Route66 account, you can ignore this email.`,
    });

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
    return this.users.update(user.id, { emailVerified: true });
  }
}
