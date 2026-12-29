import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { ConsoleMailer, ResendMailer, type Mailer } from "./core/mailer";
import { RateLimiter } from "./core/rate-limit";
import { PayseraGateway } from "./core/paysera";
import { PayseraClassicGateway } from "./core/paysera-classic";
import { AdminCouponsService } from "./modules/admin/coupons.service";
import { AdminCustomersService } from "./modules/admin/customers.service";
import { AdminDashboardService } from "./modules/admin/dashboard.service";
import { AdminEsimsService } from "./modules/admin/esims.service";
import { AdminFulfilmentService } from "./modules/admin/fulfilment.service";
import { AdminOrdersService } from "./modules/admin/orders.service";
import { AdminPlansService } from "./modules/admin/plans.service";
import { AdminSupportService } from "./modules/admin/support.service";
import { AdminWebhooksService } from "./modules/admin/webhooks.service";
import { AuthRepository } from "./modules/auth/auth.repository";
import { Alerts } from "./modules/fulfilment/alerts";
import { DeliveryMailer } from "./modules/fulfilment/delivery";
import { FulfilmentEngine } from "./modules/fulfilment/engine";
import { UsageService } from "./modules/fulfilment/usage";
import { WebhookInbox } from "./modules/fulfilment/webhook-inbox";
import { KeepgoClient } from "./modules/keepgo/client";
import { readKeepgoConfig } from "./modules/keepgo/env";
import { CheckoutService } from "./modules/orders/checkout.service";
import { payseraHandler } from "./modules/orders/paysera-events";
import { TopUpService } from "./modules/orders/top-up.service";
import { AuthService } from "./modules/auth/auth.service";
import { EmailChangeService } from "./modules/auth/email-change.service";
import { EmailVerificationService } from "./modules/auth/email-verification.service";
import { PasswordResetService } from "./modules/auth/password-reset.service";
import { VerificationRepository } from "./modules/auth/verification.repository";
import { UserRepository } from "./modules/users/user.repository";
import { SupportChatService } from "./modules/support/chat.service";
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
const paysera = new PayseraGateway(process.env.PAYSERA_CLIENT_ID, process.env.PAYSERA_CLIENT_SECRET);
/** The card window on our checkout page (Paysera Checkout Classic). */
export const payseraClassic = new PayseraClassicGateway(process.env.PAYSERA_CLASSIC_PROJECT_ID, process.env.PAYSERA_CLASSIC_PASSWORD);

const userRepository = new UserRepository(db);
const authRepository = new AuthRepository(db);
const verificationRepository = new VerificationRepository(db);

export const userService = new UserService(userRepository);
export const emailVerificationService = new EmailVerificationService(
  verificationRepository,
  userRepository,
  mailer,
);
export const emailChangeService = new EmailChangeService(verificationRepository, userRepository, mailer);
/** Email change codes: 5 per account per 15 minutes (plus a 1-minute cooldown between codes). */
export const emailChangeLimiter = new RateLimiter(5, 15 * 60 * 1000);
export const authService = new AuthService(authRepository, userRepository, emailVerificationService);
export const passwordResetService = new PasswordResetService(
  verificationRepository,
  userRepository,
  authRepository,
  mailer,
);
/** Mobile app Google code exchanges: 10 per IP per 15 minutes, the same budget as admin sign-in. */
export const googleAppExchangeLimiter = new RateLimiter(10, 15 * 60 * 1000);
/** Signed-in password changes: 5 attempts per account per 15 minutes, so the current password can't be guessed. */
export const passwordChangeLimiter = new RateLimiter(5, 15 * 60 * 1000);
/** "Forgot password" requests: 5 per IP per 15 minutes (plus a 1-minute cooldown per account). */
export const passwordResetLimiter = new RateLimiter(5, 15 * 60 * 1000);
const supportInbox = process.env.MAIL_FROM || "support@avealo.com";
export const supportService = new SupportService(
  mailer,
  supportInbox,
  new RateLimiter(5, 10 * 60 * 1000),
  new RateLimiter(3, 60 * 60 * 1000),
);
/** Live chat: 5 new chats per IP per hour; 20 messages per chat per minute. */
export const supportChatService = new SupportChatService(
  db,
  mailer,
  supportInbox,
  new RateLimiter(5, 60 * 60 * 1000),
  new RateLimiter(20, 60 * 1000),
);

// ─── Keepgo, checkout & fulfilment ───────────────────────────────────────────

const { config: keepgoConfig, problem } = readKeepgoConfig();
/** What's wrong with the KEEPGO_ settings, if anything. */
export const keepgoProblem = problem;
export const keepgoWebhookSecrets = keepgoConfig.webhookSecrets;
export const keepgo = new KeepgoClient(keepgoConfig);

export const checkoutService = new CheckoutService(db, paysera, payseraClassic, keepgo);
export const topUpService = new TopUpService(db, keepgo);
export { paysera };
/** Starting a checkout: 10 per IP per 10 minutes. */
export const checkoutLimiter = new RateLimiter(10, 10 * 60 * 1000);
/** Public catalogue API: 120 requests per IP per minute. */
export const catalogueLimiter = new RateLimiter(120, 60 * 1000);
/** Public exchange rates API: 60 requests per IP per minute. */
export const ratesLimiter = new RateLimiter(60, 60 * 1000);

export const alerts = new Alerts(db, mailer, supportInbox);
export const deliveryMailer = new DeliveryMailer(db, mailer, alerts);
export const fulfilmentEngine = new FulfilmentEngine(db, keepgo, alerts);
export const usageService = new UsageService(db, keepgo, deliveryMailer);

// ─── Admin panel ─────────────────────────────────────────────────────────────


/** Admin sign-in attempts: 10 per IP per 15 minutes. */
export const adminLoginLimiter = new RateLimiter(10, 15 * 60 * 1000);

export const adminSupportService = new AdminSupportService(db, mailer, supportInbox);
export const adminDashboardService = new AdminDashboardService(db, adminSupportService);
export const adminOrdersService = new AdminOrdersService(db, paysera, mailer);
export const adminEsimsService = new AdminEsimsService(db, keepgo, usageService);
export const adminCustomersService = new AdminCustomersService(db, authService);
export const adminFulfilmentService = new AdminFulfilmentService(db, keepgo, fulfilmentEngine);
export const adminPlansService = new AdminPlansService(db);
export const adminCouponsService = new AdminCouponsService(db);
export const adminWebhooksService = new AdminWebhooksService(db);

export const handlePayseraEvent = payseraHandler(checkoutService, adminOrdersService);
export const webhookInbox = new WebhookInbox(
  db,
  { keepgo: (event) => usageService.handleEvent(event), paysera: handlePayseraEvent },
  randomUUID(),
);
