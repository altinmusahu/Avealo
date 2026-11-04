import "server-only";
import { db } from "@/lib/db";
import { ConsoleMailer } from "./core/mailer";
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
// Swap for a real provider (Resend, SES, Postmark…) before launch.
const mailer = new ConsoleMailer();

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
  process.env.SUPPORT_EMAIL ?? "support@avealo.example",
  new RateLimiter(5, 10 * 60 * 1000),
);
