import { createDb, type Db } from "@route66/db";
import { inject } from "vitest";

let shared: Db | undefined;

/** Prisma client connected to the per-run test container. */
export function testDb(): Db {
  shared ??= createDb(inject("databaseUrl"), { max: 4 });
  return shared;
}

/** Empties every table (keeps the migration history). Call in beforeEach. */
export async function resetDb(db: Db = testDb()) {
  const tables = await db.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  const list = tables.map(({ tablename }) => `"public"."${tablename}"`).join(", ");
  await db.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}
