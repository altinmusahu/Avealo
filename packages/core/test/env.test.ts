import { describe, expect, it } from "vitest";
import { EnvError, parseEnv } from "../src/env.ts";

const valid = {
  NODE_ENV: "test",
  APP_URL: "http://localhost:3000",
  DATABASE_URL: "postgresql://u:p@localhost:5433/db",
  BETTER_AUTH_SECRET: "x".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
  STRIPE_SECRET_KEY: "sk_test_123",
  STRIPE_WEBHOOK_SECRET: "whsec_123",
  ESIM_PROVIDER: "mock",
  EMAIL_PROVIDER: "log",
  EMAIL_FROM: "Route66 <hello@example.com>",
  ADMIN_ALERT_EMAIL: "ops@example.com",
};

describe("parseEnv", () => {
  it("accepts a complete configuration and applies defaults", () => {
    const env = parseEnv(valid);
    expect(env.LOG_LEVEL).toBe("info");
    expect(env.CORS_ORIGINS).toEqual([]);
    expect(env.GOOGLE_CLIENT_ID).toBeUndefined();
  });

  it("treats empty strings as unset and splits CORS origins", () => {
    const env = parseEnv({
      ...valid,
      GOOGLE_CLIENT_ID: "",
      CORS_ORIGINS: "https://a.com, https://b.com",
    });
    expect(env.GOOGLE_CLIENT_ID).toBeUndefined();
    expect(env.CORS_ORIGINS).toEqual(["https://a.com", "https://b.com"]);
  });

  it("lists every missing or invalid variable", () => {
    const { DATABASE_URL: _db, ...rest } = valid;
    expect(() => parseEnv({ ...rest, STRIPE_SECRET_KEY: "pk_live_x" })).toThrowError(
      /DATABASE_URL[\s\S]*STRIPE_SECRET_KEY/,
    );
  });

  it("requires OAuth credentials in pairs", () => {
    expect(() => parseEnv({ ...valid, GOOGLE_CLIENT_ID: "id" })).toThrowError(
      /GOOGLE_CLIENT_SECRET/,
    );
  });

  it("requires a Resend key when sending through Resend", () => {
    expect(() => parseEnv({ ...valid, EMAIL_PROVIDER: "resend" })).toThrowError(/RESEND_API_KEY/);
  });

  it("refuses the log email provider in production", () => {
    expect(() => parseEnv({ ...valid, NODE_ENV: "production" })).toThrowError(EnvError);
  });
});
