import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

let container: StartedPostgreSqlContainer | undefined;

/** One throwaway Postgres per test run, migrated with the real migration files. */
export async function setup(project: TestProject) {
  container = await new PostgreSqlContainer("postgres:16-alpine").start();
  const databaseUrl = container.getConnectionUri();

  // Run the Prisma CLI that @route66/db depends on, with this Node binary (no shell, any OS).
  const dbPackage = path.resolve(import.meta.dirname, "../../../db");
  const prismaCli = createRequire(path.join(dbPackage, "package.json")).resolve(
    "prisma/build/index.js",
  );
  execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
    cwd: dbPackage,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "pipe",
  });

  project.provide("databaseUrl", databaseUrl);
}

export async function teardown() {
  await container?.stop();
}
