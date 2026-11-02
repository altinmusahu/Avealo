import type { Db, DbClient, PaymentStatus, Prisma, RefundStatus } from "@route66/db";

export function createPaymentRepository(db: Db) {
  return {
    create(data: Prisma.PaymentUncheckedCreateInput, tx: DbClient = db) {
      return tx.payment.create({ data });
    },

    findByIntentId(stripePaymentIntentId: string, tx: DbClient = db) {
      return tx.payment.findUnique({
        where: { stripePaymentIntentId },
        include: { refunds: true },
      });
    },

    /** Records how the customer paid ("card", "apple_pay", "google_pay", "twint"). */
    async setMethod(stripePaymentIntentId: string, method: string, tx: DbClient = db) {
      const { count } = await tx.payment.updateMany({
        where: { stripePaymentIntentId },
        data: { method },
      });
      return count === 1;
    },

    findLatestSucceededForOrder(orderId: string, tx: DbClient = db) {
      return tx.payment.findFirst({
        where: { orderId, status: { in: ["SUCCEEDED", "PARTIALLY_REFUNDED"] } },
        orderBy: { createdAt: "desc" },
        include: { refunds: true },
      });
    },

    /** Conditional status change; returns whether the row moved. */
    async transition(
      id: string,
      from: PaymentStatus[],
      to: PaymentStatus,
      extra: Omit<Prisma.PaymentUpdateManyMutationInput, "status"> = {},
      tx: DbClient = db,
    ) {
      const { count } = await tx.payment.updateMany({
        where: { id, status: { in: from } },
        data: { ...extra, status: to },
      });
      return count === 1;
    },

    // ── Refunds ───────────────────────────────────────────────────────────

    /** Idempotent on the Stripe refund id: Stripe retries and webhooks may report it again. */
    upsertRefund(
      data: {
        paymentId: string;
        orderItemId?: string | null;
        stripeRefundId: string;
        amountMinor: number;
        reason?: string | null;
        status: RefundStatus;
      },
      tx: DbClient = db,
    ) {
      return tx.refund.upsert({
        where: { stripeRefundId: data.stripeRefundId },
        create: data,
        update: { status: data.status },
      });
    },

    findRefundForItem(orderItemId: string, tx: DbClient = db) {
      return tx.refund.findFirst({
        where: { orderItemId, status: { not: "FAILED" } },
      });
    },

    async sumRefunded(paymentId: string, tx: DbClient = db) {
      const result = await tx.refund.aggregate({
        where: { paymentId, status: { not: "FAILED" } },
        _sum: { amountMinor: true },
      });
      return result._sum.amountMinor ?? 0;
    },
  };
}

export type PaymentRepository = ReturnType<typeof createPaymentRepository>;
