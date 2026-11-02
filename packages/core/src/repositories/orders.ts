import type { Db, DbClient, FulfilmentStatus, OrderStatus, Prisma } from "@route66/db";
import type { PaginationQuery } from "@route66/shared";
import { pageArgs, toPage } from "./pagination.ts";

const orderDetail = {
  items: {
    // Stable order: per-item refund amounts depend on it.
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: { esim: { select: { id: true } } },
  },
  payments: { orderBy: { createdAt: "asc" }, include: { refunds: true } },
} satisfies Prisma.OrderInclude;

export type OrderDetail = Prisma.OrderGetPayload<{ include: typeof orderDetail }>;

const orderItemForFulfilment = {
  order: { select: { id: true, orderNumber: true, userId: true, email: true, status: true } },
  plan: { include: { provider: true } },
  targetEsim: true,
  esim: true,
} satisfies Prisma.OrderItemInclude;

export type OrderItemForFulfilment = Prisma.OrderItemGetPayload<{
  include: typeof orderItemForFulfilment;
}>;

export function createOrderRepository(db: Db) {
  return {
    create(
      data: Omit<Prisma.OrderUncheckedCreateInput, "items" | "payments">,
      items: Omit<Prisma.OrderItemUncheckedCreateWithoutOrderInput, "orderId">[],
      tx: DbClient = db,
    ): Promise<OrderDetail> {
      return tx.order.create({ data: { ...data, items: { create: items } }, include: orderDetail });
    },

    findById(id: string, tx: DbClient = db): Promise<OrderDetail | null> {
      return tx.order.findUnique({ where: { id }, include: orderDetail });
    },

    findByIdForUser(id: string, userId: string, tx: DbClient = db): Promise<OrderDetail | null> {
      return tx.order.findFirst({ where: { id, userId }, include: orderDetail });
    },

    findByNumber(orderNumber: string, tx: DbClient = db): Promise<OrderDetail | null> {
      return tx.order.findUnique({ where: { orderNumber }, include: orderDetail });
    },

    async listForUser(userId: string, page: PaginationQuery, tx: DbClient = db) {
      const rows = await tx.order.findMany({
        where: { userId },
        include: orderDetail,
        ...pageArgs(page),
      });
      return toPage(rows, page.limit);
    },

    async listForAdmin(filter: { status?: OrderStatus }, page: PaginationQuery, tx: DbClient = db) {
      const rows = await tx.order.findMany({
        where: filter.status ? { status: filter.status } : {},
        include: orderDetail,
        ...pageArgs(page),
      });
      return toPage(rows, page.limit);
    },

    /**
     * Moves the order to `to` only if it is currently in one of `from`. Returns whether it
     * moved — this is how concurrent webhooks / jobs avoid double transitions.
     */
    async transition(
      id: string,
      from: OrderStatus[],
      to: OrderStatus,
      extra: Omit<Prisma.OrderUpdateManyMutationInput, "status"> = {},
      tx: DbClient = db,
    ) {
      const { count } = await tx.order.updateMany({
        where: { id, status: { in: from } },
        data: { ...extra, status: to },
      });
      return count === 1;
    },

    /** Gives a newly verified account its past guest orders (same email, no owner yet). */
    async attachGuestOrders(userId: string, email: string, tx: DbClient = db) {
      const orders = await tx.order.findMany({
        where: { userId: null, email: { equals: email, mode: "insensitive" } },
        select: { id: true },
      });
      const ids = orders.map((order) => order.id);
      if (ids.length === 0) return ids;
      await tx.order.updateMany({ where: { id: { in: ids } }, data: { userId } });
      return ids;
    },

    listStalePending(createdBefore: Date, limit: number, tx: DbClient = db) {
      return tx.order.findMany({
        where: { status: "PENDING", createdAt: { lt: createdBefore } },
        include: { payments: true },
        orderBy: { createdAt: "asc" },
        take: limit,
      });
    },

    // ── Items ─────────────────────────────────────────────────────────────

    findItemForFulfilment(id: string, tx: DbClient = db): Promise<OrderItemForFulfilment | null> {
      return tx.orderItem.findUnique({ where: { id }, include: orderItemForFulfilment });
    },

    /** Claims an item for processing unless it already finished. Returns false if not claimable. */
    async startItemAttempt(id: string, tx: DbClient = db) {
      const { count } = await tx.orderItem.updateMany({
        where: { id, status: { in: ["PENDING", "PROCESSING"] } },
        data: { status: "PROCESSING", attempts: { increment: 1 } },
      });
      return count === 1;
    },

    async finishItem(
      id: string,
      status: Extract<FulfilmentStatus, "SUCCEEDED" | "FAILED">,
      lastError: string | null,
      tx: DbClient = db,
    ) {
      const { count } = await tx.orderItem.updateMany({
        where: { id, status: "PROCESSING" },
        data: { status, lastError },
      });
      return count === 1;
    },

    recordItemError(id: string, lastError: string, tx: DbClient = db) {
      return tx.orderItem.update({ where: { id }, data: { lastError } });
    },

    /** Puts failed items back in the queue (admin retry). Returns the ids that were reset. */
    async resetFailedItems(orderId: string, tx: DbClient = db) {
      const failed = await tx.orderItem.findMany({
        where: { orderId, status: "FAILED", refunds: { none: {} } },
        select: { id: true },
      });
      const ids = failed.map((item) => item.id);
      if (ids.length > 0) {
        await tx.orderItem.updateMany({
          where: { id: { in: ids } },
          data: { status: "PENDING", attempts: 0, lastError: null },
        });
      }
      return ids;
    },

    listItemStatuses(orderId: string, tx: DbClient = db) {
      return tx.orderItem.findMany({
        where: { orderId },
        select: { id: true, status: true, unitPriceMinor: true },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      });
    },
  };
}

export type OrderRepository = ReturnType<typeof createOrderRepository>;
