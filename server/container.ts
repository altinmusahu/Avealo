import "server-only";
import { db } from "@/lib/db";
import { ConsoleMailer, ResendMailer, type Mailer } from "./core/mailer";
import { RateLimiter } from "./core/rate-limit";
import { AuthRepository } from "./modules/auth/auth.repository";
import { AuthService } from "./modules/auth/auth.service";
import { EmailVerificationService } from "./modules/auth/email-verification.service";
import { VerificationRepository } from "./modules/auth/verification.repository";
import { UserRepository } from "./modules/users/user.repository";
import { SupportService } from "./modules/support/support.service";
import { UserService } from "./modules/users/user.service";

/**
 * Composition root: the one place repositories and services are wired
 * together. Routes import services from here; nothing else calls `new`.
 */
/**
 * Real email through Resend when RESEND_API_KEY is set; otherwise emails are
 * printed to the server console. MAIL_FROM must use a domain verified in
 * Resend — resend.dev's test sender only delivers to your own Resend address.
 */
function createMailer(): Mailer {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return new ConsoleMailer();
  return new ResendMailer(apiKey, process.env.MAIL_FROM || "Avealo <info@avealo.com>");
}

const mailer = createMailer();

const userRepository = new UserRepository(db);
const authRepository = new AuthRepository(db);
const verificationRepository = new VerificationRepository(db);

export const userService = new UserService(userRepository);
export const emailVerificationService = new EmailVerificationService(
  verificationRepository,
  userRepository,
  mailer,
);
export const authService = new AuthService(authRepository, userRepository, emailVerificationService);
export const supportService = new SupportService(
  mailer,
  process.env.MAIL_FROM || "support@avealo.com",
  new RateLimiter(5, 10 * 60 * 1000),
  new RateLimiter(3, 60 * 60 * 1000),
);
