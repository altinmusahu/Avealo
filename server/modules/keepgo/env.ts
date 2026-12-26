import "server-only";
import { z } from "zod";

/**
 * Keepgo settings from the environment. Surrounding quotes are dropped: a .env
 * file strips them, but hosting dashboards (Railway…) keep them in the value.
 */
const clean = (value: string | undefined) => value?.trim().replace(/^(["'])(.*)\1$/, "$2").trim() || undefined;

const DEFAULT_BASE_URL = "https://myaccount.keepgo.com/api/v2";

const schema = z
  .object({
    KEEPGO_BASE_URL: z.url({ protocol: /^https$/, error: "must be an https:// address" }).default(DEFAULT_BASE_URL),
    KEEPGO_API_KEY: z.string().optional(),
    KEEPGO_ACCESS_TOKEN: z.string().optional(),
    /** Two secrets, separated by a comma, while the key is being changed at Keepgo. */
    KEEPGO_WEBHOOK_SECRET: z.string().optional(),
    KEEPGO_PURCHASES_ENABLED: z.enum(["true", "false"], { error: 'must be "true" or "false"' }).default("false"),
  })
  .superRefine((env, ctx) => {
    if (Boolean(env.KEEPGO_API_KEY) !== Boolean(env.KEEPGO_ACCESS_TOKEN)) {
      ctx.addIssue({ code: "custom", message: "KEEPGO_API_KEY and KEEPGO_ACCESS_TOKEN must be set together" });
    }
    if (env.KEEPGO_PURCHASES_ENABLED === "true" && (!env.KEEPGO_API_KEY || !env.KEEPGO_WEBHOOK_SECRET)) {
      ctx.addIssue({
        code: "custom",
        message: "KEEPGO_PURCHASES_ENABLED=true also needs KEEPGO_API_KEY, KEEPGO_ACCESS_TOKEN and KEEPGO_WEBHOOK_SECRET",
      });
    }
  });

export type KeepgoConfig = {
  baseUrl: string;
  apiKey: string | undefined;
  accessToken: string | undefined;
  webhookSecrets: string[];
  /** The master switch for anything that spends the Keepgo balance. Off unless set to "true". */
  purchasesEnabled: boolean;
};

const DISABLED: KeepgoConfig = {
  baseUrl: DEFAULT_BASE_URL,
  apiKey: undefined,
  accessToken: undefined,
  webhookSecrets: [],
  purchasesEnabled: false,
};

/** Reads and checks the settings. Problems name the variable, never its value. */
export function readKeepgoConfig(
  env: Record<string, string | undefined> = process.env,
): { config: KeepgoConfig; problem: string | null } {
  const parsed = schema.safeParse(Object.fromEntries(Object.keys(schema.shape).map((key) => [key, clean(env[key])])));
  if (!parsed.success) {
    const problem = parsed.error.issues.map((issue) => [issue.path.join("."), issue.message].filter(Boolean).join(" ")).join("; ");
    return { config: DISABLED, problem };
  }
  const values = parsed.data;
  return {
    config: {
      baseUrl: values.KEEPGO_BASE_URL.replace(/\/+$/, ""),
      apiKey: values.KEEPGO_API_KEY,
      accessToken: values.KEEPGO_ACCESS_TOKEN,
      webhookSecrets: (values.KEEPGO_WEBHOOK_SECRET ?? "").split(",").map((secret) => secret.trim()).filter(Boolean),
      purchasesEnabled: values.KEEPGO_PURCHASES_ENABLED === "true",
    },
    problem: null,
  };
}
