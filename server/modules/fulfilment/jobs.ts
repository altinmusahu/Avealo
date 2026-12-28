import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { FulfilmentState, FulfilmentStatus, OrderStatus } from "@/lib/generated/prisma/enums";
import { refreshNetworks, type NetworksProgress } from "@/server/modules/catalogue/networks";
import { getSettings } from "@/server/modules/catalogue/settings";
import { syncCatalogue } from "@/server/modules/catalogue/sync";
import type { KeepgoClient } from "@/server/modules/keepgo/client";
import type { CheckoutService } from "@/server/modules/orders/checkout.service";
import type { Alerts } from "./alerts";
import type { DeliveryMailer } from "./delivery";
import type { FulfilmentEngine } from "./engine";
import { acquireLease } from "./lease";
import { BUYABLE_ORDER, enqueuePaidOrder } from "./queue";
import { reconcile } from "./reconcile";
import type { UsageService } from "./usage";
import type { WebhookInbox } from "./webhook-inbox";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

export const HEARTBEAT = "heartbeat";
export const BALANCE_JOB = "job:balance";
export const CATALOGUE_JOB = "job:catalogue";
export const RECONCILE_JOB = "job:reconcile";
const NETWORKS_JOB = "job:networks";
/** Written by the balance job, shown in the admin panel. */
export type BalanceValue = { balanceMinor: number };

type Services = {
  db: PrismaClient;
  keepgo: KeepgoClient;
  engine: FulfilmentEngine;
  usage: UsageService;
  delivery: DeliveryMailer;
  inbox: WebhookInbox;
  alerts: Alerts;
  checkout: CheckoutService;
};

type Job = { key: string; everyMs: number; retryMs: number; run: () => Promise<unknown> };

/** Everything the worker does, as loops that each run on their own, so a slow purchase never holds up the rest. */
export function createLoops(services: Services) {
  const { db, keepgo, engine, usage, delivery, inbox, alerts, checkout } = services;
  const owner = randomUUID();

  const jobs: Job[] = [
    { key: CATALOGUE_JOB, everyMs: HOUR, retryMs: 5 * MINUTE, run: async () => ({ ...(await syncCatalogue(db, keepgo)) }) },
    {
      key: NETWORKS_JOB,
      everyMs: MINUTE,
      retryMs: 5 * MINUTE,
      run: async () => {
        const state = await db.workerState.findUnique({ where: { key: NETWORKS_JOB }, select: { value: true } });
        return refreshNetworks(db, keepgo, (state?.value ?? null) as NetworksProgress | null);
      },
    },
    {
      key: BALANCE_JOB,
      everyMs: 10 * MINUTE,
      retryMs: 2 * MINUTE,
      run: async (): Promise<BalanceValue> => {
        const [balanceMinor, { lowBalanceMinor }] = await Promise.all([keepgo.getBalanceMinor(), getSettings(db)]);
        if (balanceMinor < lowBalanceMinor) {
          await alerts.raise("low-balance", "The Keepgo balance is low", `It’s $${(balanceMinor / 100).toFixed(2)}. Orders will wait once it runs out.`, 24 * HOUR);
        } else {
          await alerts.clear("low-balance");
        }
        return { balanceMinor };
      },
    },
    { key: RECONCILE_JOB, everyMs: 24 * HOUR, retryMs: 30 * MINUTE, run: () => reconcile(db, keepgo, alerts) },
  ];
  /** These need no Keepgo credentials. */
  const localJobs: Job[] = [
    { key: "job:payments", everyMs: 5 * MINUTE, retryMs: MINUTE, run: () => sweepPayments(db, checkout) },
    { key: "job:watch", everyMs: 5 * MINUTE, retryMs: MINUTE, run: () => watchQueue(db, keepgo, alerts) },
  ];

  async function runJobs() {
    for (const job of keepgo.configured ? [...localJobs, ...jobs] : localJobs) {
      // The lease is kept, not released: it's what spaces the runs out, across restarts and workers.
      if (!(await acquireLease(db, job.key, owner, job.everyMs))) continue;
      try {
        const value = await job.run();
        await db.workerState.update({ where: { key: job.key }, data: { lastRunAt: new Date(), ...(value ? { value: value as Prisma.InputJsonValue } : {}) } });
      } catch (error) {
        console.error(`[${job.key}] failed:`, (error as Error).message);
        await db.workerState.updateMany({ where: { key: job.key, lockedBy: owner }, data: { lockedUntil: new Date(Date.now() + job.retryMs) } });
      }
    }
  }

  async function purchases() {
    if (keepgo.configured) {
      await engine.resumeBalance();
      while (await engine.submitNext());
      while (await engine.resolveUnknown());
    }
    const lastRunAt = new Date();
    await db.workerState.upsert({ where: { key: HEARTBEAT }, create: { key: HEARTBEAT, lastRunAt }, update: { lastRunAt } });
  }

  return [
    { name: "purchases", everyMs: 5 * SECOND, run: purchases },
    { name: "results", everyMs: 5 * SECOND, run: async () => void (keepgo.configured && (await engine.pollProcessing())) },
    { name: "webhooks", everyMs: 5 * SECOND, run: async () => void (await inbox.process()) },
    {
      name: "emails",
      everyMs: 5 * SECOND,
      run: async () => {
        await delivery.sendDue();
        await delivery.notifyDelays();
      },
    },
    { name: "usage", everyMs: 30 * SECOND, run: async () => void (keepgo.configured && (await usage.refreshDue())) },
    { name: "jobs", everyMs: 20 * SECOND, run: runJobs },
  ];
}

/**
 * Catches payments whose webhook never arrived, and paid orders that somehow
 * have nothing queued, so no paid order depends on a single message.
 */
export async function sweepPayments(db: PrismaClient, checkout: CheckoutService) {
  const now = Date.now();
  const waiting = await db.order.findMany({
    where: {
      status: OrderStatus.PENDING,
      paymentRef: { not: null },
      createdAt: { lt: new Date(now - 3 * MINUTE), gt: new Date(now - 5 * 24 * HOUR) },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, orderNumber: true },
  });
  for (const order of waiting) {
    await checkout.confirmPayment(order.id).catch((error: Error) => console.error(`[payments] ${order.orderNumber}: ${error.message}`));
  }

  const unqueued = await db.order.findMany({
    where: { status: { in: BUYABLE_ORDER }, items: { some: { status: FulfilmentStatus.PENDING, fulfilment: null } } },
    take: 100,
    select: { id: true },
  });
  for (const order of unqueued) await db.$transaction((tx) => enqueuePaidOrder(tx, order.id));
}

/** Speaks up when paid purchases aren't moving although nothing failed. */
export async function watchQueue(db: PrismaClient, keepgo: KeepgoClient, alerts: Alerts) {
  const stalled = await db.fulfilment.count({
    where: {
      status: FulfilmentState.PENDING,
      createdAt: { lt: new Date(Date.now() - 10 * MINUTE) },
      orderItem: { order: { status: { in: BUYABLE_ORDER } } },
    },
  });
  if (stalled === 0) return alerts.clear("stalled");
  await alerts.raise(
    "stalled",
    `${stalled} paid ${stalled === 1 ? "purchase is" : "purchases are"} not moving`,
    keepgo.purchasesEnabled ? "Check the worker’s logs." : "Buying from Keepgo is switched off (KEEPGO_PURCHASES_ENABLED), so they’re waiting.",
  );
}
