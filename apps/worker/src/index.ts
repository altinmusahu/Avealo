import path from "node:path";
import { config } from "dotenv";
import { getEnv, getLogger } from "@route66/core";

// Local dev reads the repo-root .env; on Railway variables are injected.
config({ path: path.resolve(import.meta.dirname, "../../../.env"), quiet: true });

const logger = getLogger().child({ service: "worker" });

async function main() {
  const env = getEnv(); // refuses to start on invalid configuration
  logger.info({ nodeEnv: env.NODE_ENV, provider: env.ESIM_PROVIDER }, "worker started");

  // Job registration lands in phase 6 (pg-boss).
  await new Promise<void>((resolve) => {
    for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => resolve());
  });
  logger.info("worker stopped");
}

main().catch((error: unknown) => {
  logger.fatal({ err: error }, "worker crashed");
  process.exit(1);
});
