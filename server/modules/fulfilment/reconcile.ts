import "server-only";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { FulfilmentState, OrderStatus } from "@/lib/generated/prisma/enums";
import type { KeepgoClient } from "@/server/modules/keepgo/client";
import { maskIccid } from "@/server/modules/keepgo/errors";
import { keepgoDate } from "@/server/modules/keepgo/schemas";
import type { Alerts } from "./alerts";

const HOUR = 60 * 60 * 1000;
const WINDOW_MS = 48 * HOUR;

export type Reconciliation = {
  at: string;
  /** Paid orders that never got a purchase queued. */
  unqueued: string[];
  /** Purchases open for more than a day. */
  stuck: string[];
  /** Recent Keepgo lines that belong to no order (masked). */
  unclaimedLines: string[];
  /** Recent Keepgo charges that belong to no order. */
  unexplainedCharges: string[];
};

/** Compares the last two days of paid orders with Keepgo's lines and charges. Only reports, never corrects. */
export async function reconcile(db: PrismaClient, keepgo: KeepgoClient, alerts: Alerts): Promise<Reconciliation> {
  const now = Date.now();
  const since = new Date(now - WINDOW_MS);
  const settled = now - HOUR;

  const [unqueued, stuck, firstPage, transactions] = await Promise.all([
    db.order.findMany({
      where: {
        status: { in: [OrderStatus.PAID, OrderStatus.PARTIALLY_FULFILLED] },
        updatedAt: { lt: new Date(settled) },
        items: {
          some: {
            status: { in: ["PENDING", "PROCESSING"] },
            OR: [{ fulfilment: null }, { fulfilment: { status: FulfilmentState.REFUNDED } }],
          },
        },
      },
      select: { orderNumber: true },
      take: 50,
    }),
    db.fulfilment.findMany({
      where: {
        status: { notIn: [FulfilmentState.FULFILLED, FulfilmentState.FAILED, FulfilmentState.REFUNDED] },
        createdAt: { lt: new Date(now - 24 * HOUR) },
      },
      select: { status: true, orderItem: { select: { order: { select: { orderNumber: true } } } } },
      take: 50,
    }),
    keepgo.getLines(1),
    keepgo.getTransactions(),
  ]);
  const lines = [...firstPage.items];
  for (let page = 2; page <= Math.min(firstPage.last_page, 20); page++) lines.push(...(await keepgo.getLines(page)).items);

  const recentLines = lines.filter((line) =>
    line.data_bundles.some((bundle) => {
      const at = keepgoDate(bundle.assigned_at)?.getTime();
      return at !== undefined && at > since.getTime() && at < settled;
    }),
  );
  const known = new Set(
    (await db.esim.findMany({ where: { iccid: { in: recentLines.map((line) => line.iccid) } }, select: { iccid: true } })).map((esim) => esim.iccid),
  );
  const recentCharges = transactions.filter((transaction) => {
    const at = keepgoDate(transaction.created_at)?.getTime();
    return transaction.transaction_id && at !== undefined && at > since.getTime() && at < settled && !/fail|declin|cancel/i.test(transaction.status ?? "");
  });
  const accounted = new Set(
    (
      await db.fulfilment.findMany({
        where: { transactionId: { in: recentCharges.flatMap((charge) => charge.transaction_id ?? []) } },
        select: { transactionId: true },
      })
    ).map((row) => row.transactionId),
  );

  const report: Reconciliation = {
    at: new Date(now).toISOString(),
    unqueued: unqueued.map((order) => order.orderNumber),
    stuck: stuck.map((row) => `${row.orderItem.order.orderNumber} (${row.status})`),
    unclaimedLines: recentLines.filter((line) => !known.has(line.iccid)).map((line) => maskIccid(line.iccid)),
    unexplainedCharges: recentCharges.filter((charge) => !accounted.has(charge.transaction_id)).map((charge) => charge.transaction_id!),
  };
  const lists = [
    ["Paid orders that were never queued", report.unqueued],
    ["Purchases open for more than a day", report.stuck],
    ["Keepgo lines without an order", report.unclaimedLines],
    ["Keepgo charges without an order", report.unexplainedCharges],
  ] as const;
  const problems = lists.filter(([, items]) => items.length > 0);
  if (problems.length) {
    await alerts.raise("reconciliation", "Daily check found differences", problems.map(([title, items]) => `${title}: ${items.join(", ")}`).join("\n"), 20 * HOUR);
  }
  return report;
}
