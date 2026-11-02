import { createHash, randomUUID } from "node:crypto";
import type { DbClient } from "@route66/db";
import { fromPrisma, PgBoss } from "pg-boss";
import { z } from "zod";
import type { Logger } from "../logger.ts";

export const JOBS = {
  fulfilOrderItem: "fulfil-order-item",
  syncUsage: "sync-usage",
  expireEsims: "expire-esims",
  syncCatalogue: "sync-catalogue",
  cleanupPendingOrders: "cleanup-pending-orders",
} as const;

export const fulfilOrderItemPayload = z.object({ orderItemId: z.string().min(1) });
export type FulfilOrderItemPayload = z.infer<typeof fulfilOrderItemPayload>;

/** Fulfilment attempts per item, including the first (tracked on OrderItem.attempts). */
export const MAX_FULFILMENT_ATTEMPTS = 5;

export interface JobQueue {
  /** Resolves once the queue is ready; call before opening a transaction that enqueues. */
  ready(): Promise<void>;
  /**
   * Enqueues one fulfilment job per item. Pass `tx` to insert the jobs in the same
   * database transaction as the state change that requires them. Repeated calls for
   * the same item are no-ops unless `retry` is set (admin retry after a failure).
   */
  enqueueFulfilment(orderItemIds: string[], options?: { tx?: DbClient; retry?: boolean }): Promise<void>;
}

/** Stable UUID for a string, so the same logical job always gets the same pg-boss id. */
function deterministicUuid(key: string) {
  const hex = createHash("sha256").update(key).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export type PgBossQueue = {
  boss: PgBoss;
  queue: JobQueue;
  start(): Promise<void>;
  stop(): Promise<void>;
};

/**
 * pg-boss lives in the same Postgres ("pgboss" schema), so enqueuing can join the
 * caller's transaction. The web app only sends jobs (no maintenance / cron);
 * the worker runs everything.
 */
export function createPgBossQueue(options: {
  connectionString: string;
  role: "web" | "worker";
  logger: Logger;
}): PgBossQueue {
  const isWorker = options.role === "worker";
  const boss = new PgBoss({
    connectionString: options.connectionString,
    max: isWorker ? 10 : 3,
    supervise: isWorker,
    schedule: isWorker,
  });
  boss.on("error", (error) => options.logger.error({ err: error }, "pg-boss error"));

  let started: Promise<void> | undefined;
  const start = () =>
    (started ??= (async () => {
      await boss.start();
      await boss.createQueue(JOBS.fulfilOrderItem, {
        retryLimit: MAX_FULFILMENT_ATTEMPTS - 1,
        retryDelay: 30,
        retryBackoff: true,
        retryDelayMax: 600,
        expireInSeconds: 300,
      });
      for (const name of [
        JOBS.syncUsage,
        JOBS.expireEsims,
        JOBS.syncCatalogue,
        JOBS.cleanupPendingOrders,
      ]) {
        // Scheduled maintenance jobs: one at a time, no retries (the next run catches up).
        await boss.createQueue(name, { policy: "singleton", retryLimit: 0 });
      }
    })());

  const queue: JobQueue = {
    ready: start,
    async enqueueFulfilment(orderItemIds, { tx, retry = false } = {}) {
      await start();
      for (const orderItemId of orderItemIds) {
        const payload: FulfilOrderItemPayload = { orderItemId };
        await boss.send(JOBS.fulfilOrderItem, payload, {
          id: retry ? randomUUID() : deterministicUuid(`fulfil:${orderItemId}`),
          // pg-boss's Prisma adapter runs the INSERT inside the caller's transaction.
          ...(tx && { db: fromPrisma(tx) }),
        });
      }
    },
  };

  return {
    boss,
    queue,
    start,
    async stop() {
      if (started) await boss.stop({ graceful: true, timeout: 20_000 });
    },
  };
}
