import { getEnv, getLogger } from "@route66/core";

const logger = getLogger().child({ service: "web" });

try {
  const env = getEnv();
  logger.info({ nodeEnv: env.NODE_ENV }, "web server starting");
} catch (error) {
  // Next.js would log this and keep serving 500s; exit so the platform sees a failed deploy.
  logger.fatal({ err: error }, "invalid configuration, shutting down");
  process.exit(1);
}
