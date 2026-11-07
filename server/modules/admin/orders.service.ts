import "server-only";
import { Prisma, type PrismaClient } from "@/lib/generated/prisma/client";
import {
  EsimStatus,
  FulfilmentStatus,
  OrderItemType,
  OrderSource,
  OrderStatus,
  PaymentStatus,
  RefundStatus,
} from "@/lib/generated/prisma/enums";
import { dataLabel, planDestination, planLabel } from "@/lib/admin/labels";
import { ConflictError, NotFoundError, ValidationError } from "@/server/core/errors";
import type { Mailer } from "@/server/core/mailer";
import type { StripeGateway } from "@/server/core/stripe";
import {
  ADMIN_PAGE_SIZE,
  attentionOrderWhere,
  contains,
  csvRow,
  pageArgs,
  planSummarySelect,
} from "./admin.shared";
import type { CreateOrderInput, OrdersQuery, RefundInput } from "./admin.schema";
import { esimDetailsEmail } from "./orders.emails";

const orderDetailSelect = {
  id: true,
  orderNumber: true,
  email: true,
  status: true,
  currency: true,
  totalMinor: true,
  source: true,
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
    },
  },
  payments: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      stripePaymentIntentId: true,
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

type OrderRecord = Prisma.OrderGetPayload<{ select: typeof orderDetailSelect }>;

/** Refunds that have left (or are leaving) the account count against what's refundable. */
const COUNTED_REFUNDS: RefundStatus[] = [RefundStatus.PENDING, RefundStatus.SUCCEEDED];

function refundable(payment: OrderRecord["payments"][number]) {
  if (payment.status !== PaymentStatus.SUCCEEDED) return 0;
  const refunded = payment.refunds
    .filter((refund) => COUNTED_REFUNDS.includes(refund.status))
    .reduce((sum, refund) => sum + refund.amountMinor, 0);
  return Math.max(0, payment.amountMinor - refunded);
}

export type OrderDetail = ReturnType<AdminOrdersService["toDetail"]>;

export class AdminOrdersService {
  constructor(
    private readonly db: PrismaClient,
    private readonly stripe: StripeGateway,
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
                { payments: { some: { stripePaymentIntentId: contains(search) } } },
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
    const hasFailedItems = order.items.some((item) => item.status === FulfilmentStatus.FAILED);
    const hasDelivered = order.items.some((item) => item.esim && item.esim.status !== EsimStatus.CANCELLED);
    const isPaid = succeeded.length > 0 || order.source === OrderSource.ADMIN;
    const closed = order.status === OrderStatus.CANCELLED || order.status === OrderStatus.REFUNDED;

    return {
      ...order,
      itemsLabel: itemsLabel(order.items),
      refundableMinor,
      timeline: timeline(order),
      can: {
        retry: hasFailedItems && isPaid && !closed,
        resendEmail: hasDelivered,
        refund: refundableMinor > 0,
        cancel: !closed && !hasDelivered && refundableMinor === 0,
      },
      openIntents: openIntents.length,
    };
  }

  /** Options for the "Create order" dialog. */
  async planOptions() {
    const plans = await this.db.plan.findMany({
      where: { archivedAt: null },
      select: planSummarySelect,
      orderBy: { slug: "asc" },
    });
    return plans.map((plan) => ({ id: plan.id, label: `${planLabel(plan)} · ${plan.validityDays} days`, slug: plan.slug }));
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
        payments: { select: { stripePaymentIntentId: true } },
      },
    });
    return [
      csvRow(["Order", "Email", "Items", "Source", "Status", "Currency", "Total", "Coupon", "Payment intents", "Created (UTC)"]),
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
          row.payments.map((p) => p.stripePaymentIntentId).join(" "),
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
   * Puts failed items back in the fulfilment queue (status PENDING) for the
   * fulfilment worker to pick up again; attempts are kept for the record.
   */
  async retryFulfilment(id: string) {
    const order = await this.require(id);
    if (!order.can.retry) throw new ConflictError("This order has no failed items that can be retried");
    const { count } = await this.db.$transaction(async (tx) => {
      const result = await tx.orderItem.updateMany({
        where: { orderId: id, status: FulfilmentStatus.FAILED },
        data: { status: FulfilmentStatus.PENDING },
      });
      if (order.status === OrderStatus.FAILED) {
        await tx.order.update({ where: { id }, data: { status: OrderStatus.PAID } });
      }
      return result;
    });
    return { queued: count };
  }

  async resendEsimEmail(id: string) {
    const order = await this.require(id);
    const esims = order.items.flatMap((item) =>
      item.esim && item.esim.status !== EsimStatus.CANCELLED
        ? [{ label: planLabel(item.plan), iccid: item.esim.iccid, lpaString: item.esim.lpaString }]
        : [],
    );
    if (esims.length === 0) throw new ConflictError("This order has no delivered eSIMs to send");
    await this.mailer.send(esimDetailsEmail(order.email, order.orderNumber, esims));
    return { sentTo: order.email, esims: esims.length };
  }

  /** Refunds through Stripe, newest payment first, then records it. */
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

    const alreadyRefunded = payment.amountMinor - refundable(payment);
    const stripeRefund = await this.stripe.refund({
      paymentIntentId: payment.stripePaymentIntentId,
      amountMinor,
      reason,
      idempotencyKey: `admin-refund:${payment.id}:${alreadyRefunded}:${amountMinor}`,
    });

    const status =
      stripeRefund.status === "succeeded"
        ? RefundStatus.SUCCEEDED
        : stripeRefund.status === "failed"
          ? RefundStatus.FAILED
          : stripeRefund.status === "canceled"
            ? RefundStatus.CANCELLED
            : RefundStatus.PENDING;

    return this.db.$transaction(async (tx) => {
      // upsert: a retried request returns the same Stripe refund (idempotency key).
      await tx.refund.upsert({
        where: { stripeRefundId: stripeRefund.id },
        create: { paymentId: payment.id, stripeRefundId: stripeRefund.id, amountMinor, status },
        update: { status },
      });
      const remaining = order.refundableMinor - (COUNTED_REFUNDS.includes(status) ? amountMinor : 0);
      if (COUNTED_REFUNDS.includes(status)) {
        await tx.order.update({
          where: { id },
          data: { status: remaining === 0 ? OrderStatus.REFUNDED : OrderStatus.PARTIALLY_REFUNDED },
        });
      }
      return { refundId: stripeRefund.id, status };
    });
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
    // Stop the customer from completing a payment for a cancelled order.
    for (const payment of open) await this.stripe.cancelPaymentIntent(payment.stripePaymentIntentId);

    await this.db.$transaction([
      this.db.payment.updateMany({
        where: { id: { in: open.map((p) => p.id) } },
        data: { status: PaymentStatus.CANCELLED },
      }),
      this.db.order.update({ where: { id }, data: { status: OrderStatus.CANCELLED } }),
    ]);
    return { cancelled: true };
  }

  /** A complimentary order (no charge), queued for fulfilment like any paid order. */
  async createComplimentary(input: CreateOrderInput) {
    const plan = await this.db.plan.findUnique({ where: { id: input.planId }, select: { id: true, archivedAt: true } });
    if (!plan || plan.archivedAt) {
      throw new ValidationError("Choose an active plan", { fieldErrors: { planId: ["Choose an active plan"] } });
    }
    const user = await this.db.user.findUnique({ where: { email: input.email }, select: { id: true } });

    // Order numbers are sequential; a concurrent insert of the same number retries.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await this.db.order.create({
          data: {
            orderNumber: await this.nextOrderNumber(),
            email: input.email,
            userId: user?.id,
            currency: input.currency,
            totalMinor: 0,
            source: OrderSource.ADMIN,
            status: OrderStatus.PAID,
            items: { create: { planId: plan.id, type: OrderItemType.NEW_ESIM, unitPriceMinor: 0 } },
          },
          select: { id: true, orderNumber: true },
        });
      } catch (err) {
        const duplicate = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
        if (!duplicate || attempt === 2) throw err;
      }
    }
    throw new ConflictError("Couldn’t allocate an order number — try again");
  }

  private async nextOrderNumber() {
    const [row] = await this.db.$queryRaw<{ max: number | null }[]>`
      SELECT MAX(CAST(SUBSTRING("orderNumber" FROM 4) AS INTEGER)) AS max
      FROM orders
      WHERE "orderNumber" ~ '^AV-[0-9]{1,9}$'`;
    return `AV-${Math.max(10_000, Number(row?.max ?? 0)) + 1}`;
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
