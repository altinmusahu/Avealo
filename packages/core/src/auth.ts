import type { Db } from "@route66/db";
import { USER_ROLES } from "@route66/shared";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { bearer } from "better-auth/plugins/bearer";
import type { Env } from "./env.ts";
import type { Logger } from "./logger.ts";
import type { EmailSender } from "./notifications/email.ts";
import { resetPasswordTemplate, verifyEmailTemplate } from "./notifications/templates.ts";
import type { UserService } from "./services/user-service.ts";

type AuthDeps = {
  db: Db;
  env: Env;
  logger: Logger;
  email: EmailSender;
  userService: UserService;
};

/**
 * Better Auth: email/password + Google + Apple, cookie sessions for the web and
 * bearer tokens for mobile (the token is returned in the `set-auth-token` header
 * on sign-in and sent back as `Authorization: Bearer <token>`).
 */
export function createAuth({ db, env, logger, email, userService }: AuthDeps) {
  const log = logger.child({ component: "auth" });

  /** Auth emails must not break sign-up when the email provider hiccups; the user can resend. */
  const sendSafely = async (
    to: string,
    rendered: { subject: string; html: string; text: string },
  ) => {
    try {
      await email.send({ to, ...rendered });
    } catch (error) {
      log.error({ err: error, subject: rendered.subject }, "failed to send auth email");
    }
  };

  /** Never let linking fail a sign-in; it is retried on the next one. */
  const linkGuestPurchases = async (userId: string) => {
    try {
      await userService.linkGuestPurchases(userId);
    } catch (error) {
      log.error({ err: error, userId }, "failed to link guest purchases");
    }
  };

  const google =
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } }
      : {};
  const apple =
    env.APPLE_CLIENT_ID && env.APPLE_CLIENT_SECRET
      ? {
          apple: {
            clientId: env.APPLE_CLIENT_ID,
            clientSecret: env.APPLE_CLIENT_SECRET,
            appBundleIdentifier: env.APPLE_APP_BUNDLE_IDENTIFIER,
          },
        }
      : {};

  return betterAuth({
    appName: "Route66 eSIM",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: prismaAdapter(db, { provider: "postgresql" }),
    trustedOrigins: [env.APP_URL, ...env.CORS_ORIGINS, "https://appleid.apple.com"],

    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) =>
        sendSafely(user.email, resetPasswordTemplate({ url })),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) =>
        sendSafely(user.email, verifyEmailTemplate({ url })),
      afterEmailVerification: async (user) => linkGuestPurchases(user.id),
    },
    socialProviders: { ...google, ...apple },

    user: {
      additionalFields: {
        // Server-owned: clients can never set these through Better Auth endpoints.
        role: { type: [...USER_ROLES], input: false, required: false, defaultValue: "CUSTOMER" },
        locale: { type: "string", input: false, required: false, defaultValue: "en" },
        preferredCurrency: { type: "string", input: false, required: false, defaultValue: "EUR" },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30, // 30 days
      updateAge: 60 * 60 * 24, // refresh expiry at most daily
    },
    databaseHooks: {
      session: {
        // Covers password sign-in, social sign-in and auto sign-in after verification.
        create: { after: async (session) => linkGuestPurchases(session.userId) },
      },
    },

    // In-memory, per instance (enough for a single web instance; see README).
    rateLimit: {
      enabled: env.NODE_ENV !== "test",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 3 },
        "/request-password-reset": { window: 300, max: 3 },
        "/send-verification-email": { window: 300, max: 3 },
      },
    },
    advanced: {
      // Let Prisma's @default(cuid()) generate ids, like every other table.
      database: { generateId: false },
      // Railway terminates TLS at its proxy and forwards the client IP.
      ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
    },
    plugins: [bearer()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
