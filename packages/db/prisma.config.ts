import path from "node:path";
import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Local dev reads the repo-root .env; on Railway the variables are injected and no file exists.
config({ path: path.resolve(import.meta.dirname, "../../.env"), quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // Optional so `prisma generate` works without a database (CI, fresh clones).
  datasource: { url: process.env.DATABASE_URL },
});
