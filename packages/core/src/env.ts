import { z } from "zod";

/** Treat `FOO=` (empty) in .env files the same as an unset variable. */
const optionalString = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().optional(),
);

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error", "fatal"]).default("info"),
    APP_URL: z.url(),
    CORS_ORIGINS: optionalString.transform((value) =>
      value
        ? value
            .split(",")
            .map((origin) => origin.trim())
            .filter(Boolean)
        : [],
    ),

    DATABASE_URL: z
      .string()
      .regex(/^postgres(ql)?:\/\//, "must be a postgres:// connection string"),

    BETTER_AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),
    BETTER_AUTH_URL: z.url(),
    GOOGLE_CLIENT_ID: optionalString,
    GOOGLE_CLIENT_SECRET: optionalString,
    APPLE_CLIENT_ID: optionalString,
    APPLE_CLIENT_SECRET: optionalString,
    APPLE_APP_BUNDLE_IDENTIFIER: optionalString,

    STRIPE_SECRET_KEY: z.string().startsWith("sk_", "must be a Stripe secret key (sk_…)"),
    STRIPE_WEBHOOK_SECRET: z
      .string()
      .startsWith("whsec_", "must be a Stripe webhook secret (whsec_…)"),

    ESIM_PROVIDER: z.enum(["mock"]),
    ESIM_PROVIDER_API_KEY: optionalString,
    ESIM_PROVIDER_WEBHOOK_SECRET: optionalString,
    MOCK_PROVIDER_FAILURE_RATE: z.coerce.number().min(0).max(1).default(0.1),

    EMAIL_PROVIDER: z.enum(["resend", "log"]).default("resend"),
    RESEND_API_KEY: optionalString,
    EMAIL_FROM: z.string().min(3),
    ADMIN_ALERT_EMAIL: z.email(),
  })
  .superRefine((env, ctx) => {
    const pairs = [
      ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
      ["APPLE_CLIENT_ID", "APPLE_CLIENT_SECRET"],
    ] as const;
    for (const [a, b] of pairs) {
      if (Boolean(env[a]) !== Boolean(env[b])) {
        ctx.addIssue({
          code: "custom",
          path: [env[a] ? b : a],
          message: `set both ${a} and ${b}, or neither`,
        });
      }
    }
    if (env.EMAIL_PROVIDER === "resend" && !env.RESEND_API_KEY) {
      ctx.addIssue({
        code: "custom",
        path: ["RESEND_API_KEY"],
        message: "required when EMAIL_PROVIDER=resend",
      });
    }
    if (env.NODE_ENV === "production" && env.EMAIL_PROVIDER === "log") {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_PROVIDER"],
        message: `"log" is not allowed in production`,
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export class EnvError extends Error {
  override name = "EnvError";
}

/** Parses and validates environment variables. Throws EnvError listing every problem. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new EnvError(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}

let cached: Env | undefined;

/** Validated process environment, parsed once. Call at startup so a bad config fails fast. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
