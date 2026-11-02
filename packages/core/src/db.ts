import { createDb, type Db } from "@route66/db";
import { getEnv } from "./env.ts";

// Survives Next.js dev hot reloads, which would otherwise open a new pool per reload.
const globalForDb = globalThis as typeof globalThis & { __route66Db?: Db };

/** Process-wide Prisma client for the configured DATABASE_URL. */
export function getDb(): Db {
  globalForDb.__route66Db ??= createDb(getEnv().DATABASE_URL);
  return globalForDb.__route66Db;
}
