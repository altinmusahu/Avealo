import "server-only";
import { Prisma, type PrismaClient } from "@/lib/generated/prisma/client";
import {
  EsimStatus,
  FulfilmentState,
  FulfilmentStatus,
  OrderItemType,
  OrderSource,
  OrderStatus,
  PaymentStatus,
  RefundStatus,
} from "@/lib/generated/prisma/enums";
import { dataLabel, planDestination, planLabel } from "@/lib/admin/labels";
import { validityLabel } from "@/lib/format";
import { ConflictError, NotFoundError, ValidationError } from "@/server/core/errors";
import type { Mailer } from "@/server/core/mailer";
import { PAYSERA_RECEIVED, type PayseraGateway, type PayseraRefundStatus } from "@/server/core/paysera";
import {
  ADMIN_PAGE_SIZE,
  attentionOrderWhere,
  contains,
  csvRow,
  pageArgs,
  planSummarySelect,
} from "./admin.shared";
import type { CreateOrderInput, OrdersQuery, RefundInput } from "./admin.schema";
import { invoiceAttachmentFor } from "@/server/modules/orders/invoice";
import { createWithOrderNumber } from "@/server/modules/orders/order-number";
import { onSaleWhere } from "@/server/modules/catalogue/catalogue";
import { planNames } from "@/server/modules/catalogue/plan-names";
import { enqueuePaidOrder, settleOrder } from "@/server/modules/fulfilment/queue";
import { languageFor } from "@/server/modules/users/language";
import { esimDetailsEmail } from "./orders.emails";

const orderDetailSelect = {
  id: true,
  orderNumber: true,
  email: true,
  status: true,
  currency: true,
  totalMinor: true,
  source: true,
  paymentRef: true,
  paymentLinkId: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { id: true, name: true } },
  coupon: { select: { code: true, percentOff: true, amountOffMinor: true } },
  items: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      type: true,
      status: true,
      attempts: true,
      unitPriceMinor: true,
      updatedAt: true,
      plan: { select: planSummarySelect },
      esim: { select: { id: true, iccid: true, status: true, lpaString: true } },
      targetEsim: { select: { iccid: true } },
      fulfilment: { select: { id: true, status: true, uncertain: true, keepgoRequestId: true } },
    },
  },
  payments: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      providerPaymentId: true,
      status: true,
      amountMinor: true,
      createdAt: true,
      updatedAt: true,
      refunds: {
        orderBy: { createdAt: "asc" },
        select: { id: true, amountMinor: true, status: true, createdAt: true },
      },
    },
  },
} satisfies Prisma.OrderSelect;

/** Plans Keepgo itself has confirmed and that are on sale. */
const buyablePlanWhere = {
  ...onSaleWhere,
  bundle: { ...onSaleWhere.bundle, syncedAt: { not: null } },
} satisfies Prisma.PlanWhereInput;

const STOPPABLE: FulfilmentState[] = [
  FulfilmentState.PENDING,
  FulfilmentState.PROCESSING,
  FulfilmentState.AWAITING_BALANCE,
  FulfilmentState.UNKNOWN,
  FulfilmentState.NEEDS_REVIEW,
];

/** Failed, and Keepgo certainly didn't issue it. */
const canRetry = (item: OrderRecord["items"][number]) =>
  item.status === FulfilmentStatus.FAILED &&
  item.fulfilment?.status === FulfilmentState.FAILED &&
  !item.fulfilment.uncertain &&
  item.fulfilment.keepgoRequestId === null;

type OrderRecord = Prisma.OrderGetPayload<{ select: typeof orderDetailSelect }>;

/** Refunds that have left (or are leaving) the account count against what's refundable. */
const COUNTED_REFUNDS: RefundStatus[] = [RefundStatus.PENDING, RefundStatus.SUCCEEDED];

/** Paysera takes one refund per payment (a partial one too), so a payment with a refund has nothing left. */
function refundable(payment: OrderRecord["payments"][number]) {
  if (payment.status !== PaymentStatus.SUCCEEDED) return 0;
  if (payment.refunds.some((refund) => COUNTED_REFUNDS.includes(refund.status))) return 0;
  const refunded = payment.refunds
    .filter((refund) => COUNTED_REFUNDS.includes(refund.status))
    .reduce((sum, refund) => sum + refund.amountMinor, 0);
  return Math.max(0, payment.amountMinor - refunded);
}

export type OrderDetail = ReturnType<AdminOrdersService["toDetail"]>;

function refundStatus(status: PayseraRefundStatus) {
  return status === "completed" ? RefundStatus.SUCCEEDED : status === "failed" ? RefundStatus.FAILED : RefundStatus.PENDING;
}

export class AdminOrdersService {
  constructor(
    private readonly db: PrismaClient,
    private readonly paysera: PayseraGateway,
    private readonly mailer: Mailer,
  ) {}

  // ─── Reads ──────────────────────────────────────────────────────────────

  private where({ q, status, source, currency }: OrdersQuery, withStatus = true): Prisma.OrderWhereInput {
    const search = q?.trim();
    return {
      AND: [
        withStatus && status === "ATTENTION" ? attentionOrderWhere : {},
        withStatus && status && status !== "ATTENTION" ? { status } : {},
        source ? { source } : {},
        currency ? { currency } : {},
        search
          ? {
              OR: [
                { orderNumber: contains(search) },
                { email: contains(search) },
                { payments: { some: { providerPaymentId: contains(search) } } },
                { paymentRef: contains(search) },
              ],
            }
          : {},
      ],
    };
  }

  async list(query: OrdersQuery) {
    const where = this.where(query);
    const [rows, total, statusCounts, attention] = await Promise.all([
      this.db.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        ...pageArgs(query.page),
        select: {
          id: true,
          orderNumber: true,
          email: true,
          status: true,
          source: true,
          currency: true,
          totalMinor: true,
          createdAt: true,
          items: { select: { type: true, plan: { select: planSummarySelect } } },
        },
      }),
      this.db.order.count({ where }),
      this.db.order.groupBy({ by: ["status"], where: this.where(query, false), _count: { _all: true } }),
      this.db.order.count({ where: { AND: [this.where(query, false), attentionOrderWhere] } }),
    ]);

    const counts: Record<string, number> = { ATTENTION: attention };
    let all = 0;
    for (const row of statusCounts) {
      counts[row.status] = row._count._all;
      all += row._count._all;
    }
    counts.ALL = all;

    return {
      rows: rows.map((row) => ({ ...row, itemsLabel: itemsLabel(row.items) })),
      total,
      page: query.page,
      pageSize: ADMIN_PAGE_SIZE,
      counts,
    };
  }

  async get(id: string) {
    const order = await this.db.order.findUnique({ where: { id }, select: orderDetailSelect });
    return order ? this.toDetail(order) : null;
  }

  toDetail(order: OrderRecord) {
    const succeeded = order.payments.filter((p) => p.status === PaymentStatus.SUCCEEDED);
    const refundableMinor = succeeded.reduce((sum, p) => sum + refundable(p), 0);
    const openIntents = order.payments.filter(
      (p) => p.status === PaymentStatus.PENDING || p.status === PaymentStatus.REQUIRES_ACTION,
    );
    const retryable = order.items.some((item) => canRetry(item));
    const hasDelivered = order.items.some((item) => item.esim && item.esim.status !== EsimStatus.CANCELLED);
    const isPaid = succeeded.length > 0 || order.source === OrderSource.ADMIN;
    const closed = order.status === OrderStatus.CANCELLED || order.status === OrderStatus.REFUNDED;

    return {
      ...order,
      itemsLabel: itemsLabel(order.items),
      refundableMinor,
      timeline: timeline(order),
      can: {
        retry: retryable && isPaid && !closed,
        resendEmail: hasDelivered,
        refund: refundableMinor > 0,
        cancel: !closed && !hasDelivered && refundableMinor === 0,
      },
      // Unpaid Paysera checkouts whose payment page is still open, plus any pending payment rows.
      openIntents: openIntents.length + (order.status === OrderStatus.PENDING && order.paymentLinkId ? 1 : 0),
    };
  }

  /** Options for the "Create order" dialog: what's on sale, with what it takes from the Keepgo balance. */
  async planOptions() {
    const plans = await this.db.plan.findMany({
      where: buyablePlanWhere,
      select: { ...planSummarySelect, costMinor: true },
      orderBy: { slug: "asc" },
    });
    return plans
      .map((plan) => ({
        id: plan.id,
        label: `${planDestination(plan)} · ${dataLabel(plan.dataMb)} · ${validityLabel(plan.validityDays)} · costs $${(plan.costMinor / 100).toFixed(2)}`,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, "en", { numeric: true }));
  }

  async exportCsv(query: OrdersQuery) {
    const rows = await this.db.order.findMany({
      where: this.where(query),
      orderBy: { createdAt: "desc" },
      take: 10_000,
      select: {
        orderNumber: true,
        email: true,
        status: true,
        source: true,
        currency: true,
        totalMinor: true,
        createdAt: true,
        coupon: { select: { code: true } },
        items: { select: { type: true, plan: { select: planSummarySelect } } },
        payments: { select: { providerPaymentId: true } },
      },
    });
    return [
      csvRow(["Order", "Email", "Items", "Source", "Status", "Currency", "Total", "Coupon", "Paysera payments", "Created (UTC)"]),
      ...rows.map((row) =>
        csvRow([
          row.orderNumber,
          row.email,
          itemsLabel(row.items),
          row.source,
          row.status,
          row.currency,
          (row.totalMinor / 100).toFixed(2),
          row.coupon?.code,
          row.payments.map((p) => p.providerPaymentId).join(" "),
          row.createdAt.toISOString(),
        ]),
      ),
    ];
  }

  // ─── Writes ─────────────────────────────────────────────────────────────

  private async require(id: string) {
    const order = await this.db.order.findUnique({ where: { id }, select: orderDetailSelect });
    if (!order) throw new NotFoundError("Order");
    return this.toDetail(order);
  }

  /**
   * Puts failed items back in the buying queue with their original key, so
   * Keepgo can't issue them twice. Items whose purchase may have gone through
   * are left to the Fulfilment page, where the risk is spelled out.
   */
  async retryFulfilment(id: string) {
    const order = await this.require(id);
    if (!order.can.retry) {
      throw new ConflictError("Nothing here can be retried safely. Open Fulfilment to decide what happens with this order.");
    }
    const items = order.items.filter(canRetry);
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.fulfilment.updateMany({
        where: { orderItemId: { in: items.map((item) => item.id) }, status: FulfilmentState.FAILED, uncertain: false, keepgoRequestId: null },
        data: { status: FulfilmentState.PENDING, nextAttemptAt: new Date(), checks: 0 },
      });
      if (count !== items.length) throw new ConflictError("This order has just changed. Reload the page.");
      await tx.orderItem.updateMany({ where: { id: { in: items.map((item) => item.id) } }, data: { status: FulfilmentStatus.PROCESSING } });
      await settleOrder(tx, id);
      return { queued: count };
    });
  }

  async resendEsimEmail(id: string) {
    const order = await this.require(id);
    const owner = await this.db.order.findUnique({ where: { id }, select: { user: { select: { locale: true } } } });
    const locale = await languageFor(this.db, id, owner?.user);
    const { label } = await planNames(locale);
    const esims = order.items.flatMap((item) =>
      item.esim && item.esim.status !== EsimStatus.CANCELLED
        ? [{ label: label(item.plan), iccid: item.esim.iccid, lpaString: item.esim.lpaString }]
        : [],
    );
    if (esims.length === 0) throw new ConflictError("This order has no delivered eSIMs to send");
    const invoice = await invoiceAttachmentFor(this.db, order.id);
    await this.mailer.send(await esimDetailsEmail(order.email, order.orderNumber, esims, locale, invoice));
    return { sentTo: order.email, esims: esims.length };
  }

  /** Refunds through Paysera, newest payment first, then records it. */
  async refund(id: string, { amountMinor, reason }: RefundInput) {
    const order = await this.require(id);
    if (amountMinor > order.refundableMinor) {
      throw new ValidationError("Amount is more than what’s left to refund", {
        fieldErrors: { amountMinor: [`At most ${(order.refundableMinor / 100).toFixed(2)} can be refunded`] },
      });
    }
    const payment = [...order.payments].reverse().find((p) => refundable(p) >= amountMinor);
    if (!payment) {
      throw new ConflictError("No single payment covers that amount — refund each payment separately");
    }

    const paymentId = await this.payseraPaymentId(order, payment);
    // With all the money going back, nothing more is bought for this order.
    const stopped = amountMinor === order.refundableMinor ? await this.stopPurchases(id, FulfilmentState.REFUNDED) : [];
    const remote = await this.paysera
      .refund({
        paymentId,
        amountMinor,
        currency: order.currency,
        reference: `${order.orderNumber} ${reason.replaceAll("_", " ")}`,
        idempotencyKey: `admin-refund:${payment.id}:${amountMinor}`,
      })
      .catch(async (error) => {
        await this.resumePurchases(stopped);
        throw error;
      });
    if (remote.status === "failed") await this.resumePurchases(stopped);
    const status = refundStatus(remote.status);

    return this.db.$transaction(async (tx) => {
      // upsert: a retried request returns the same Paysera refund (idempotency key).
      await tx.refund.upsert({
        where: { providerRefundId: remote.refund_id },
        create: { paymentId: payment.id, providerRefundId: remote.refund_id, amountMinor, status },
        update: { status },
      });
      const remaining = order.refundableMinor - (COUNTED_REFUNDS.includes(status) ? amountMinor : 0);
      if (COUNTED_REFUNDS.includes(status)) {
        await tx.order.update({
          where: { id },
          data: { status: remaining === 0 ? OrderStatus.REFUNDED : OrderStatus.PARTIALLY_REFUNDED },
        });
      }
      return { refundId: remote.refund_id, status };
    });
  }

  /** Takes an order's open purchases out of the queue. Refused while one is being bought this very moment. */
  private async stopPurchases(orderId: string, status: FulfilmentState) {
    return this.db.$transaction(async (tx) => {
      const where = { orderItem: { orderId } };
      const open = await tx.fulfilment.findMany({ where: { ...where, status: { in: STOPPABLE } }, select: { id: true, status: true } });
      for (const row of open) {
        const { count } = await tx.fulfilment.updateMany({ where: { id: row.id, status: row.status }, data: { status } });
        if (count === 0) throw new ConflictError("The eSIM is being bought right now. Try again in a minute.");
      }
      if (await tx.fulfilment.count({ where: { ...where, status: FulfilmentState.SUBMITTING } })) {
        throw new ConflictError("The eSIM is being bought right now. Try again in a minute.");
      }
      return open;
    });
  }

  private async resumePurchases(stopped: { id: string; status: FulfilmentState }[]) {
    for (const { id, status } of stopped) {
      await this.db.fulfilment.updateMany({ where: { id, status: FulfilmentState.REFUNDED }, data: { status } });
    }
  }

  /** From a Paysera refund webhook: a refund completed or failed. */
  async applyRefundStatus(providerRefundId: string, remoteStatus: PayseraRefundStatus) {
    const refund = await this.db.refund.findUnique({
      where: { providerRefundId },
      select: { id: true, payment: { select: { orderId: true } } },
    });
    if (!refund) return false;
    await this.db.refund.update({ where: { id: refund.id }, data: { status: refundStatus(remoteStatus) } });
    // A failed refund gives the amount back to what's refundable.
    const order = await this.require(refund.payment.orderId);
    if (order.status === OrderStatus.REFUNDED || order.status === OrderStatus.PARTIALLY_REFUNDED) {
      const refunded = order.payments.some((p) => p.refunds.some((r) => COUNTED_REFUNDS.includes(r.status)));
      const next = !refunded
        ? order.items.some((item) => item.esim)
          ? OrderStatus.FULFILLED
          : OrderStatus.PAID
        : order.refundableMinor === 0
          ? OrderStatus.REFUNDED
          : OrderStatus.PARTIALLY_REFUNDED;
      if (next !== order.status) await this.db.order.update({ where: { id: order.id }, data: { status: next } });
      if (!refunded) {
        // The customer has neither the money nor the eSIM now, so someone must decide.
        await this.db.fulfilment.updateMany({
          where: { orderItem: { orderId: order.id }, status: FulfilmentState.REFUNDED },
          data: { status: FulfilmentState.NEEDS_REVIEW, lastErrorCode: "refund_failed", lastError: "The refund failed at Paysera" },
        });
      }
    }
    return true;
  }

  /**
   * The Paysera payment id to refund. A payment saved before Paysera listed it
   * carries the order's id instead ("order:…"); look the real one up then.
   */
  private async payseraPaymentId(order: OrderDetail, payment: OrderRecord["payments"][number]) {
    if (payment.providerPaymentId.startsWith("classic:")) {
      // Paysera Classic (the card window) has no refund API.
      throw new ConflictError("Card-window payments are refunded in your Paysera account (Received payments), not here");
    }
    if (!payment.providerPaymentId.startsWith("order:")) return payment.providerPaymentId;
    if (!order.paymentRef) throw new ConflictError("This payment has no Paysera order to refund through");
    const settled = (await this.paysera.listPayments(order.paymentRef)).find((p) => PAYSERA_RECEIVED.includes(p.status));
    if (!settled) throw new ConflictError("Paysera has no settled payment for this order yet");
    await this.db.payment.update({ where: { id: payment.id }, data: { providerPaymentId: settled.id } });
    return settled.id;
  }

  async cancel(id: string) {
    const order = await this.require(id);
    if (!order.can.cancel) {
      throw new ConflictError(
        order.refundableMinor > 0
          ? "Refund the payment before cancelling this order"
          : "This order can’t be cancelled (it’s closed or has delivered eSIMs)",
      );
    }
    const open = order.payments.filter(
      (p) => p.status === PaymentStatus.PENDING || p.status === PaymentStatus.REQUIRES_ACTION,
    );
    // Stop the customer from completing a payment for a cancelled order. Paysera refuses while a payment
    // is mid-way on the page; then the order can't be cancelled yet, since that payment may still succeed.
    if (order.status === OrderStatus.PENDING && order.paymentLinkId) {
      await this.paysera.cancelPaymentLink(order.paymentLinkId).catch(async (error: Error) => {
        if (/cannot_be_canceled/i.test(error.message)) {
          throw new ConflictError("The customer is paying right now. Try again in a few minutes.");
        }
        // The link already expired or was used: cancel only if Paysera hasn't been paid.
        if (order.paymentRef && (await this.paysera.getOrder(order.paymentRef)).status === "paid") {
          throw new ConflictError("Paysera shows this order as paid. Refresh the order instead of cancelling it.");
        }
      });
    }

    await this.stopPurchases(id, FulfilmentState.FAILED);
    await this.db.$transaction([
      this.db.payment.updateMany({
        where: { id: { in: open.map((p) => p.id) } },
        data: { status: PaymentStatus.CANCELLED },
      }),
      this.db.order.update({ where: { id }, data: { status: OrderStatus.CANCELLED } }),
    ]);
    return { cancelled: true };
  }

  /** A complimentary order: free for the customer, bought from our Keepgo balance like any paid order. */
  async createComplimentary(input: CreateOrderInput) {
    const plan = await this.db.plan.findFirst({ where: { AND: [buyablePlanWhere, { id: input.planId }] }, select: { id: true, costMinor: true } });
    if (!plan) {
      throw new ValidationError("Choose an active plan", { fieldErrors: { planId: ["Choose an active plan"] } });
    }
    const user = await this.db.user.findUnique({ where: { email: input.email }, select: { id: true } });

    return createWithOrderNumber(this.db, (orderNumber) =>
      this.db.$transaction(async (tx) => {
        const order = await tx.order.create({
          data: {
            orderNumber,
            email: input.email,
            userId: user?.id,
            currency: input.currency,
            totalMinor: 0,
            source: OrderSource.ADMIN,
            status: OrderStatus.PAID,
            items: { create: { planId: plan.id, type: OrderItemType.NEW_ESIM, unitPriceMinor: 0, costMinor: plan.costMinor } },
          },
          select: { id: true, orderNumber: true },
        });
        await enqueuePaidOrder(tx, order.id);
        return order;
      }),
    );
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

type ItemForLabel = { type: string; plan: Parameters<typeof planLabel>[0] };

/** "Italy · Explorer 5 GB", "Top-up · Japan 3 GB", "Japan + South Korea bundle" */
export function itemsLabel(items: ItemForLabel[]) {
  if (items.length === 0) return "—";
  if (items.length === 1) {
    const [item] = items;
    return item.type === OrderItemType.TOP_UP
      ? `Top-up · ${planDestination(item.plan)} ${dataLabel(item.plan.dataMb)}`
      : planLabel(item.plan);
  }
  const names = [...new Set(items.map((item) => planDestination(item.plan)))];
  return `${names.join(" + ")} bundle`;
}

type TimelineEvent = { label: string; detail?: string; at: Date; tone: "done" | "ok" | "error" | "info" };

/** Derived from the records' own timestamps — there is no separate event log. */
function timeline(order: OrderRecord): TimelineEvent[] {
  const events: TimelineEvent[] = [{ label: "Order created", at: order.createdAt, tone: "done" }];
  for (const payment of order.payments) {
    const label =
      payment.status === PaymentStatus.SUCCEEDED
        ? "Payment succeeded"
        : payment.status === PaymentStatus.REQUIRES_ACTION
          ? "Payment requires 3-D Secure"
          : payment.status === PaymentStatus.FAILED
            ? "Payment failed"
            : payment.status === PaymentStatus.CANCELLED
              ? "Payment cancelled"
              : "Payment started";
    events.push({
      label,
      at: payment.updatedAt,
      tone: payment.status === PaymentStatus.SUCCEEDED ? "ok" : payment.status === PaymentStatus.FAILED ? "error" : "info",
    });
    for (const refund of payment.refunds) {
      events.push({
        label: `Refund ${refund.status.toLowerCase()}`,
        detail: `${(refund.amountMinor / 100).toFixed(2)} ${order.currency}`,
        at: refund.createdAt,
        tone: refund.status === RefundStatus.FAILED ? "error" : "info",
      });
    }
  }
  for (const item of order.items) {
    if (item.status === FulfilmentStatus.FAILED) {
      events.push({
        label: `Fulfilment failed (attempt ${item.attempts})`,
        detail: planLabel(item.plan),
        at: item.updatedAt,
        tone: "error",
      });
    } else if (item.status === FulfilmentStatus.FULFILLED) {
      events.push({ label: "eSIM delivered", detail: planLabel(item.plan), at: item.updatedAt, tone: "ok" });
    }
  }
  if (order.status === OrderStatus.CANCELLED) {
    events.push({ label: "Order cancelled", at: order.updatedAt, tone: "info" });
  }
  return events.sort((a, b) => a.at.getTime() - b.at.getTime());
}
