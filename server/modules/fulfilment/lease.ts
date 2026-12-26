import "server-only";
import type { PrismaClient } from "@/lib/generated/prisma/client";

/**
 * Takes a named lease if nobody holds it, in one atomic statement, so two
 * workers can never both get it. A crashed holder's lease simply runs out.
 */
export async function acquireLease(db: PrismaClient, key: string, owner: string, ms: number) {
  const rows = await db.$queryRaw<{ key: string }[]>`
    INSERT INTO worker_state (key, "lockedBy", "lockedUntil", "updatedAt")
    VALUES (${key}, ${owner}, (now() AT TIME ZONE 'UTC') + ${ms} * interval '1 millisecond', now() AT TIME ZONE 'UTC')
    ON CONFLICT (key) DO UPDATE
      SET "lockedBy" = EXCLUDED."lockedBy", "lockedUntil" = EXCLUDED."lockedUntil", "updatedAt" = EXCLUDED."updatedAt"
      WHERE worker_state."lockedUntil" IS NULL OR worker_state."lockedUntil" < (now() AT TIME ZONE 'UTC')
    RETURNING key`;
  return rows.length > 0;
}

export async function releaseLease(db: PrismaClient, key: string, owner: string) {
  await db.workerState.updateMany({ where: { key, lockedBy: owner }, data: { lockedBy: null, lockedUntil: null } });
}

/** Runs `work` while holding the lease; returns null without running it when someone else has it. */
export async function withLease<T>(db: PrismaClient, key: string, owner: string, ms: number, work: () => Promise<T>) {
  if (!(await acquireLease(db, key, owner, ms))) return null;
  try {
    return await work();
  } finally {
    await releaseLease(db, key, owner);
  }
}
