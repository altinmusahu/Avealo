import type { Db, DbClient, RefundStatus } from "@route66/db";
import { AppError } from "../errors.ts";
import type { Logger } from "../logger.ts";
import type { PaymentGateway } from "../payments/stripe.ts";
import type { Repositories } from "../repositories/index.ts";
import { paidPerItem } from "./pricing-service.ts";

export function createPaymentService({
  db,
  repos,
  payments,
  logger,
}: {
  db: Db;
  repos: Repositories;
  payments: PaymentGateway;
  logger: Logger;
}) {
  /** Derives REFUNDED / PARTIALLY_REFUNDED from the refunds recorded so far. */
  async function syncRefundedStatus(paymentId: string, amountMinor: number, tx: DbClient = db) {
    const refunded = await repos.payments.sumRefunded(paymentId, tx);
    if (refunded <= 0) return;
    await repos.payments.transition(
      paymentId,
      ["SUCCEEDED", "PARTIALLY_REFUNDED"],
      refunded >= amountMinor ? "REFUNDED" : "PARTIALLY_REFUNDED",
      {},
      tx,
    );
  }

  return {
    syncRefundedStatus,

    /**
     * Refunds what the customer paid for one order item (its unit price minus its share
     * of the coupon discount). Idempotent: a second call for the same item returns the
     * existing refund, and Stripe dedupes on the idempotency key.
     */
    async refundItem(orderItemId: string, reason: string) {
      const existing = await repos.payments.findRefundForItem(orderItemId);
      if (existing) return existing;

      const item = await repos.orders.findItemForFulfilment(orderItemId);
      if (!item) throw AppError.notFound("Order item");
      const order = await repos.orders.findById(item.orderId);
      const payment = await repos.payments.findLatestSucceededForOrder(item.orderId);
      if (!order || !payment) throw AppError.conflict("This order has no captured payment to refund");

      const index = order.items.findIndex((candidate) => candidate.id === orderItemId);
      const itemPaid = paidPerItem(order.items, order.discountMinor)[index] ?? 0;
      const remaining = payment.amountMinor - (await repos.payments.sumRefunded(payment.id));
      const amountMinor = Math.min(itemPaid, remaining);
      if (amountMinor <= 0) return null;

      const refund = await payments.refund({
        paymentIntentId: payment.stripePaymentIntentId,
        amountMinor,
        metadata: { orderId: order.id, orderItemId },
        idempotencyKey: `refund-item-${orderItemId}`,
      });
      const row = await repos.payments.upsertRefund({
        paymentId: payment.id,
        orderItemId,
        stripeRefundId: refund.id,
        amountMinor,
        reason,
        status: refund.status,
      });
      await syncRefundedStatus(payment.id, payment.amountMinor);
      logger.info({ orderId: order.id, orderItemId, amountMinor }, "refunded failed order item");
      return row;
    },

    /** Admin: refunds everything not refunded yet and marks the order REFUNDED. */
    async refundOrder(orderId: string, reason: string | undefined) {
      const order = await repos.orders.findById(orderId);
      if (!order) throw AppError.notFound("Order");
      const payment = await repos.payments.findLatestSucceededForOrder(orderId);
      if (!payment) throw AppError.conflict("This order has no captured payment to refund");

      const refundedSoFar = await repos.payments.sumRefunded(payment.id);
      const amountMinor = payment.amountMinor - refundedSoFar;
      if (amountMinor <= 0) throw AppError.conflict("This order is already fully refunded");

      const refund = await payments.refund({
        paymentIntentId: payment.stripePaymentIntentId,
        amountMinor,
        metadata: { orderId },
        // Includes what was refunded before, so a double click cannot refund twice
        // while a later, separate refund is still possible.
        idempotencyKey: `refund-order-${orderId}-${refundedSoFar}`,
      });

      await db.$transaction(async (tx) => {
        await repos.payments.upsertRefund(
          {
            paymentId: payment.id,
            stripeRefundId: refund.id,
            amountMinor,
            reason: reason ?? "Refunded by admin",
            status: refund.status,
          },
          tx,
        );
        await syncRefundedStatus(payment.id, payment.amountMinor, tx);
        await repos.orders.transition(
          orderId,
          ["PAID", "FULFILLING", "COMPLETED", "PARTIALLY_FAILED", "FAILED"],
          "REFUNDED",
          {},
          tx,
        );
      });
      logger.info({ orderId, amountMinor }, "order refunded by admin");
      return repos.orders.findById(orderId);
    },

    /** Mirrors a refund reported by Stripe (including ones made in the Stripe dashboard). */
    async recordStripeRefund(refund: {
      id: string;
      paymentIntentId: string;
      amountMinor: number;
      status: RefundStatus;
      orderItemId: string | null;
      reason: string | null;
    }) {
      const payment = await repos.payments.findByIntentId(refund.paymentIntentId);
      if (!payment) return false;
      await db.$transaction(async (tx) => {
        await repos.payments.upsertRefund(
          {
            paymentId: payment.id,
            orderItemId: refund.orderItemId,
            stripeRefundId: refund.id,
            amountMinor: refund.amountMinor,
            reason: refund.reason,
            status: refund.status,
          },
          tx,
        );
        await syncRefundedStatus(payment.id, payment.amountMinor, tx);
      });
      return true;
    },
  };
}

export type PaymentService = ReturnType<typeof createPaymentService>;
