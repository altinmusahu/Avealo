import "server-only";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import {
  type Currency,
  EsimStatus,
  FulfilmentStatus,
  OrderStatus,
  PaymentStatus,
  RefundStatus,
  WebhookStatus,
} from "@/lib/generated/prisma/enums";
import { planLabel } from "@/lib/admin/labels";
import { attentionOrderWhere, DAY_MS, paidOrderWhere, planSummarySelect, stuckFulfilmentWhere } from "./admin.shared";
import type { OverviewQuery } from "./admin.schema";
import type { AdminSupportService } from "./support.service";

export type Kpi = { value: number; previous: number };

export type AttentionItem = {
  id: string;
  kind: "fulfilment" | "order-failed" | "order-partial" | "payment-action" | "webhook-failed";
  status: string;
  title: string;
  meta: string;
  at: Date;
  orderId?: string;
  webhookId?: string;
  fulfilmentId?: string;
};

export type Overview = Awaited<ReturnType<AdminDashboardService["getOverview"]>>;

/** Read-only numbers for the Overview page and the sidebar badges. */
export class AdminDashboardService {
  constructor(
    private readonly db: PrismaClient,
    private readonly support: AdminSupportService,
  ) {}

  async getNavCounts() {
    const [orders, webhooks, support, fulfilments] = await Promise.all([
      this.db.order.count({ where: attentionOrderWhere }),
      this.db.webhookEvent.count({ where: { status: WebhookStatus.FAILED } }),
      this.support.unreadCount(),
      this.db.fulfilment.count({ where: stuckFulfilmentWhere }),
    ]);
    return { orders, webhooks, support, fulfilments };
  }

  async getOverview({ range, currency }: OverviewQuery) {
    // Whole UTC days: the current period is the last `range` days including today.
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const start = new Date(today.getTime() - (range - 1) * DAY_MS);
    const prevStart = new Date(start.getTime() - range * DAY_MS);
    const now = new Date();

    const [current, previous, esims, series, bySource, fulfilment, attention, destinations] =
      await Promise.all([
        this.periodTotals(start, now, currency),
        this.periodTotals(prevStart, start, currency),
        this.esimTotals(start, prevStart),
        this.revenueSeries(prevStart, start, range, currency),
        this.ordersBySource(start, currency),
        this.fulfilmentRate(start, currency),
        this.needsAttention(),
        this.topDestinations(start, currency),
      ]);

    return {
      range,
      currency,
      start,
      revenue: { value: current.net, previous: previous.net } satisfies Kpi,
      paidOrders: { value: current.paidOrders, previous: previous.paidOrders } satisfies Kpi,
      averageOrderMinor: current.paidOrders ? Math.round(current.gross / current.paidOrders) : 0,
      previousRevenueMinor: previous.net,
      refunds: { value: current.refunded, previous: previous.refunded } satisfies Kpi,
      refundCount: current.refundCount,
      refundRate: current.paidOrders ? current.refundCount / current.paidOrders : 0,
      esims,
      series,
      bySource,
      fulfilment,
      attention,
      destinations,
    };
  }

  /** Net revenue = successful payments − successful refunds, both by their own date. */
  private async periodTotals(from: Date, to: Date, currency: Currency) {
    const created = { gte: from, lt: to };
    const [gross, refunds, paidOrders] = await Promise.all([
      this.db.payment.aggregate({
        where: { status: PaymentStatus.SUCCEEDED, createdAt: created, order: { currency } },
        _sum: { amountMinor: true },
      }),
      this.db.refund.aggregate({
        where: { status: RefundStatus.SUCCEEDED, createdAt: created, payment: { order: { currency } } },
        _sum: { amountMinor: true },
        _count: { _all: true },
      }),
      this.db.order.count({
        where: {
          currency,
          createdAt: created,
          payments: { some: { status: PaymentStatus.SUCCEEDED } },
        },
      }),
    ]);
    const grossMinor = gross._sum.amountMinor ?? 0;
    const refunded = refunds._sum.amountMinor ?? 0;
    return {
      gross: grossMinor,
      net: grossMinor - refunded,
      refunded,
      refundCount: refunds._count._all,
      paidOrders,
    };
  }

  private async esimTotals(start: Date, prevStart: Date) {
    const [active, ready, issued, issuedBefore] = await Promise.all([
      this.db.esim.count({ where: { status: EsimStatus.ACTIVE } }),
      this.db.esim.count({ where: { status: EsimStatus.READY } }),
      this.db.esim.count({ where: { createdAt: { gte: start } } }),
      this.db.esim.count({ where: { createdAt: { gte: prevStart, lt: start } } }),
    ]);
    return { active, ready, issued: { value: issued, previous: issuedBefore } satisfies Kpi };
  }

  /** Daily net revenue for this period and the previous one, aligned day by day. */
  private async revenueSeries(prevStart: Date, start: Date, range: number, currency: Currency) {
    const [payments, refunds] = await Promise.all([
      this.db.$queryRaw<{ day: string; amount: bigint | number | null }[]>`
        SELECT to_char(date_trunc('day', p."createdAt"), 'YYYY-MM-DD') AS day,
               SUM(p."amountMinor") AS amount
        FROM payments p
        JOIN orders o ON o.id = p."orderId"
        WHERE p.status = 'SUCCEEDED'
          AND o.currency = ${currency}::"Currency"
          AND p."createdAt" >= ${prevStart}
        GROUP BY 1`,
      this.db.$queryRaw<{ day: string; amount: bigint | number | null }[]>`
        SELECT to_char(date_trunc('day', r."createdAt"), 'YYYY-MM-DD') AS day,
               SUM(r."amountMinor") AS amount
        FROM refunds r
        JOIN payments p ON p.id = r."paymentId"
        JOIN orders o ON o.id = p."orderId"
        WHERE r.status = 'SUCCEEDED'
          AND o.currency = ${currency}::"Currency"
          AND r."createdAt" >= ${prevStart}
        GROUP BY 1`,
    ]);

    const net = new Map<string, number>();
    for (const row of payments) net.set(row.day, (net.get(row.day) ?? 0) + Number(row.amount ?? 0));
    for (const row of refunds) net.set(row.day, (net.get(row.day) ?? 0) - Number(row.amount ?? 0));

    const key = (date: Date) => date.toISOString().slice(0, 10);
    return Array.from({ length: range }, (_, i) => {
      const day = new Date(start.getTime() + i * DAY_MS);
      const prevDay = new Date(prevStart.getTime() + i * DAY_MS);
      return { date: key(day), current: net.get(key(day)) ?? 0, previous: net.get(key(prevDay)) ?? 0 };
    });
  }

  private async ordersBySource(start: Date, currency: Currency) {
    const rows = await this.db.order.groupBy({
      by: ["source"],
      where: { AND: [{ currency, createdAt: { gte: start } }, paidOrderWhere] },
      _count: { _all: true },
    });
    const total = rows.reduce((sum, row) => sum + row._count._all, 0);
    return (["WEB", "IOS", "ANDROID", "ADMIN"] as const).map((source) => {
      const count = rows.find((row) => row.source === source)?._count._all ?? 0;
      return { source, count, share: total ? count / total : 0 };
    });
  }

  /** Share of finished items that delivered, among items finished this period. */
  private async fulfilmentRate(start: Date, currency: Currency) {
    const rows = await this.db.orderItem.groupBy({
      by: ["status"],
      where: {
        status: { in: [FulfilmentStatus.FULFILLED, FulfilmentStatus.FAILED] },
        order: { currency, createdAt: { gte: start } },
      },
      _count: { _all: true },
    });
    const fulfilled = rows.find((row) => row.status === FulfilmentStatus.FULFILLED)?._count._all ?? 0;
    const failed = rows.find((row) => row.status === FulfilmentStatus.FAILED)?._count._all ?? 0;
    return fulfilled + failed ? fulfilled / (fulfilled + failed) : null;
  }

  private async needsAttention() {
    const orderSelect = {
      id: true,
      orderNumber: true,
      email: true,
      status: true,
      currency: true,
      totalMinor: true,
      updatedAt: true,
      items: { select: { status: true, attempts: true, plan: { select: planSummarySelect } } },
      payments: { select: { status: true } },
    } as const;

    const [orders, orderCount, webhooks, webhookCount, stuck, stuckCount] = await Promise.all([
      this.db.order.findMany({
        where: attentionOrderWhere,
        select: orderSelect,
        orderBy: { updatedAt: "desc" },
        take: 6,
      }),
      this.db.order.count({ where: attentionOrderWhere }),
      this.db.webhookEvent.findMany({
        where: { status: WebhookStatus.FAILED },
        select: { id: true, type: true, source: true, receivedAt: true, error: true },
        orderBy: { receivedAt: "desc" },
        take: 6,
      }),
      this.db.webhookEvent.count({ where: { status: WebhookStatus.FAILED } }),
      this.db.fulfilment.findMany({
        where: stuckFulfilmentWhere,
        select: {
          id: true,
          status: true,
          lastError: true,
          updatedAt: true,
          orderItem: { select: { plan: { select: planSummarySelect }, order: { select: { orderNumber: true } } } },
        },
        orderBy: { updatedAt: "desc" },
        take: 6,
      }),
      this.db.fulfilment.count({ where: stuckFulfilmentWhere }),
    ]);

    const items: AttentionItem[] = [
      ...stuck.map(
        (row): AttentionItem => ({
          id: row.id,
          kind: "fulfilment",
          status: row.status,
          title: `${row.orderItem.order.orderNumber} · ${planLabel(row.orderItem.plan)}`,
          meta: row.lastError ?? "Waiting",
          at: row.updatedAt,
          fulfilmentId: row.id,
        }),
      ),
      ...orders.map((order): AttentionItem => {
        const label = order.items.map((item) => planLabel(item.plan)).join(" + ") || "No items";
        if (order.status === OrderStatus.FAILED) {
          const attempts = Math.max(0, ...order.items.map((item) => item.attempts));
          return {
            id: order.id,
            kind: "order-failed",
            status: "FAILED",
            title: `${order.orderNumber} · Fulfilment failed${attempts ? ` after ${attempts} attempt${attempts === 1 ? "" : "s"}` : ""}`,
            meta: label,
            at: order.updatedAt,
            orderId: order.id,
          };
        }
        if (order.status === OrderStatus.PARTIALLY_FULFILLED) {
          const done = order.items.filter((item) => item.status === FulfilmentStatus.FULFILLED).length;
          return {
            id: order.id,
            kind: "order-partial",
            status: "PARTIALLY_FULFILLED",
            title: `${order.orderNumber} · ${done} of ${order.items.length} eSIMs delivered`,
            meta: label,
            at: order.updatedAt,
            orderId: order.id,
          };
        }
        return {
          id: order.id,
          kind: "payment-action",
          status: "REQUIRES_ACTION",
          title: `${order.orderNumber} · Payment requires 3-D Secure`,
          meta: order.email,
          at: order.updatedAt,
          orderId: order.id,
        };
      }),
      ...webhooks.map(
        (event): AttentionItem => ({
          id: event.id,
          kind: "webhook-failed",
          status: "FAILED",
          title: `Webhook ${event.type} failed`,
          meta: event.error ?? event.source,
          at: event.receivedAt,
          webhookId: event.id,
        }),
      ),
    ].sort((a, b) => b.at.getTime() - a.at.getTime());

    return { total: orderCount + webhookCount + stuckCount, items: items.slice(0, 5) };
  }

  /** Country plans only — regional and global plans have no single destination. */
  private async topDestinations(start: Date, currency: Currency) {
    const grouped = await this.db.orderItem.groupBy({
      by: ["planId"],
      where: { order: { AND: [{ currency, createdAt: { gte: start } }, paidOrderWhere] } },
      _count: { _all: true },
      _sum: { unitPriceMinor: true },
    });
    if (grouped.length === 0) return { total: 0, rows: [] };

    const plans = await this.db.plan.findMany({
      where: { id: { in: grouped.map((row) => row.planId) }, coverage: "COUNTRY" },
      select: { id: true, countries: { take: 1, select: { country: { select: { isoCode: true, name: true } } } } },
    });
    const countryOf = new Map(plans.map((plan) => [plan.id, plan.countries[0]?.country]));

    const byCountry = new Map<string, { isoCode: string; name: string; orders: number; revenueMinor: number }>();
    for (const row of grouped) {
      const country = countryOf.get(row.planId);
      if (!country) continue;
      const entry = byCountry.get(country.isoCode) ?? { ...country, orders: 0, revenueMinor: 0 };
      entry.orders += row._count._all;
      entry.revenueMinor += row._sum.unitPriceMinor ?? 0;
      byCountry.set(country.isoCode, entry);
    }
    const all = [...byCountry.values()].sort((a, b) => b.orders - a.orders);
    const total = all.reduce((sum, row) => sum + row.orders, 0);
    return { total, rows: all.slice(0, 5) };
  }
}
