import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/lib/generated/prisma/client";
import { FulfilmentKind, FulfilmentStatus, OrderItemType, OrderStatus } from "@/lib/generated/prisma/enums";

/** Orders whose items may still be bought from the supplier. A partial refund doesn't cancel the eSIM. */
export const BUYABLE_ORDER: OrderStatus[] = [OrderStatus.PAID, OrderStatus.PARTIALLY_FULFILLED, OrderStatus.PARTIALLY_REFUNDED];

/**
 * Queues one supplier purchase per item of a paid order. Runs in the same
 * transaction that marks the order paid, so a paid order always has its rows.
 * Safe to repeat: `orderItemId` is unique, so an item is only ever queued once.
 */
export async function enqueuePaidOrder(tx: Prisma.TransactionClient, orderId: string) {
  const items = await tx.orderItem.findMany({
    where: { orderId, status: FulfilmentStatus.PENDING, fulfilment: null, order: { status: { in: BUYABLE_ORDER } } },
    select: {
      id: true,
      type: true,
      costMinor: true,
      plan: { select: { bundleId: true, costMinor: true } },
      targetEsim: { select: { iccid: true } },
    },
  });
  if (items.length === 0) return;

  const buyable = items.filter((item) => item.plan.bundleId !== null && (item.type === OrderItemType.NEW_ESIM || item.targetEsim));
  await tx.fulfilment.createMany({
    data: buyable.map((item) => ({
      orderItemId: item.id,
      kind: item.type === OrderItemType.TOP_UP ? FulfilmentKind.TOP_UP : FulfilmentKind.NEW_ESIM,
      idempotencyKey: randomUUID(),
      iccid: item.targetEsim?.iccid,
      expectedCostMinor: item.costMinor ?? item.plan.costMinor,
    })),
    skipDuplicates: true,
  });

  // A checkout started with a plan of the previous supplier: it can't be bought any more, so an admin refunds it.
  const orphaned = items.filter((item) => !buyable.includes(item));
  if (orphaned.length) {
    await tx.orderItem.updateMany({ where: { id: { in: orphaned.map((item) => item.id) } }, data: { status: FulfilmentStatus.FAILED } });
    await settleOrder(tx, orderId);
  }
}

/** Rolls the items' states up to the order. The row lock makes parallel deliveries of one order take turns. */
export async function settleOrder(tx: Prisma.TransactionClient, orderId: string) {
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
  const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true, items: { select: { status: true } } } });
  const open: OrderStatus[] = [OrderStatus.PAID, OrderStatus.PARTIALLY_FULFILLED, OrderStatus.FAILED];
  if (!order || !open.includes(order.status)) return;

  const count = (status: FulfilmentStatus) => order.items.filter((item) => item.status === status).length;
  const fulfilled = count(FulfilmentStatus.FULFILLED);
  const status =
    fulfilled === order.items.length
      ? OrderStatus.FULFILLED
      : fulfilled > 0
        ? OrderStatus.PARTIALLY_FULFILLED
        : count(FulfilmentStatus.FAILED) === order.items.length
          ? OrderStatus.FAILED
          : OrderStatus.PAID;
  if (status !== order.status) await tx.order.update({ where: { id: orderId }, data: { status } });
}
