import pino, { type Logger } from "pino";
import pretty from "pino-pretty";

export type { Logger };

/** Fields that must never reach the logs, wherever they appear in a log object. */
const REDACT = [
  "password",
  "*.password",
  "token",
  "*.token",
  "authorization",
  "*.authorization",
  "headers.cookie",
  "*.headers.cookie",
  "clientSecret",
  "*.clientSecret",
  "activationCode",
  "*.activationCode",
  "lpaString",
  "*.lpaString",
  "card",
  "*.card",
];

export function createLogger(options: { level: string; pretty: boolean }): Logger {
  const base = { level: options.level, redact: { paths: REDACT, censor: "[redacted]" } };
  // pino-pretty as a synchronous stream (no worker thread) so it also works inside Next.js.
  return options.pretty ? pino(base, pretty({ sync: true, ignore: "pid,hostname" })) : pino(base);
}

let root: Logger | undefined;

/** Process-wide logger. Configured from LOG_LEVEL / NODE_ENV without requiring the full env. */
export function getLogger(): Logger {
  root ??= createLogger({
    level: process.env.LOG_LEVEL ?? "info",
    pretty: process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test",
  });
  return root;
}
