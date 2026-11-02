import type { Db } from "@route66/db";
import { createContainer } from "../../src/container.ts";
import { parseEnv } from "../../src/env.ts";
import { createLogger } from "../../src/logger.ts";
import type { EmailMessage, EmailSender } from "../../src/notifications/email.ts";

export const testEnv = parseEnv({
  NODE_ENV: "test",
  APP_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://unused:unused@localhost:1/unused",
  BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-123",
  BETTER_AUTH_URL: "http://localhost:3000",
  STRIPE_SECRET_KEY: "sk_test_dummy",
  STRIPE_WEBHOOK_SECRET: "whsec_dummy",
  ESIM_PROVIDER: "mock",
  MOCK_PROVIDER_FAILURE_RATE: "0",
  EMAIL_PROVIDER: "log",
  EMAIL_FROM: "Route66 <test@example.com>",
  ADMIN_ALERT_EMAIL: "ops@example.com",
});

export const silentLogger = createLogger({ level: "silent", pretty: false });

/** Email transport that records messages so tests can read links out of them. */
export function captureEmails() {
  const sent: EmailMessage[] = [];
  const sender: EmailSender = {
    async send(message) {
      sent.push(message);
    },
  };
  return { sent, sender };
}

export function testContainer(db: Db, overrides: { email?: EmailSender } = {}) {
  return createContainer({ db, env: testEnv, logger: silentLogger, ...overrides });
}
