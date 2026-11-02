import path from "node:path";
import { config } from "dotenv";
import type { NextConfig } from "next";

// Local dev: share the repo-root .env with the worker and Prisma. Railway injects variables.
config({ path: path.resolve(import.meta.dirname, "../../.env"), quiet: true });

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@route66/core", "@route66/shared", "@route66/db"],
  // Node-only libraries that must not be bundled.
  serverExternalPackages: ["pino", "pino-pretty", "pg", "@prisma/adapter-pg"],
};

export default nextConfig;
