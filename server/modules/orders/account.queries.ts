import "server-only";
import type {
  DestinationShortcut,
  DestinationTone,
  EsimDetail,
  EsimSummary,
  OrderDetail,
  OrderSummary,
} from "@/lib/account/types";
import { toSkipTake, type Paginated, type PaginationQuery } from "@/server/core/pagination";
import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { EsimStatus, FulfilmentStatus, OrderItemType, OrderStatus } from "@/lib/generated/prisma/enums";
import { humanize, planDestination, planLabel } from "@/lib/admin/labels";
import { planSummarySelect } from "@/server/modules/admin/admin.shared";
import { INVOICEABLE_STATUSES, invoicePath } from "./invoice";

/*
 * The account area's eSIMs and orders, read from the database. Same shapes as
 * lib/account/mock.ts, so the pages only swap the import.
 */

const TONES: DestinationTone[] = ["red", "ink", "sea", "sun", "peach", "sand"];
const toneFor = (key: string) => TONES[[...key].reduce((sum, char) => sum + char.charCodeAt(0), 0) % TONES.length];

const POPULAR_DESTINATIONS: DestinationShortcut[] = [
  { slug: "kosovo", code: "XK", name: "Kosovo", kind: "country" },
  { slug: "usa", code: "US", name: "United States", kind: "country" },
  { slug: "europe-plus", code: "EU", name: "Europe", kind: "super" },
  { slug: "turkey", code: "TR", name: "Türkiye", kind: "country" },
  { slug: "global", code: "GL", name: "Global", kind: "global" },
];

const planSelect = {
  ...planSummarySelect,
  countries: {
    take: 1,
    select: { country: { select: { name: true, isoCode: true, airportCode: true, region: { select: { name: true } } } } },
  },
  provider: { select: { name: true } },
} satisfies Prisma.PlanSelect;

const orderSelect = { id: true, orderNumber: true, status: true, currency: true, createdAt: true } satisfies Prisma.OrderSelect;
type OrderRef = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;

/** The order's invoice download link, once it's been paid. */
const invoiceUrl = (order: Pick<OrderRef, "id" | "status">) =>
  INVOICEABLE_STATUSES.includes(order.status) ? invoicePath(order.id) : null;

const esimSelect = {
  id: true,
  iccid: true,
  lpaString: true,
  status: true,
  dataTotalMb: true,
  dataUsedMb: true,
  expiresAt: true,
  createdAt: true,
  updatedAt: true,
  orderItem: {
    select: {
      unitPriceMinor: true,
      plan: { select: planSelect },
      order: { select: orderSelect },
    },
  },
} satisfies Prisma.EsimSelect;

/** Paid items still waiting for their eSIM: shown as "Preparing" cards until it arrives. */
const pendingItemSelect = {
  id: true,
  unitPriceMinor: true,
  createdAt: true,
  plan: { select: planSelect },
  order: { select: orderSelect },
} satisfies Prisma.OrderItemSelect;

type Plan = Prisma.PlanGetPayload<{ select: typeof planSelect }>;
type EsimRow = Prisma.EsimGetPayload<{ select: typeof esimSelect }>;
type PendingItem = Prisma.OrderItemGetPayload<{ select: typeof pendingItemSelect }>;

/** Items of paid orders that MegaEsim is still allocating. Their id is prefixed so the detail page can tell. */
const PENDING_PREFIX = "pending-";
const pendingItemsWhere = (userId: string): Prisma.OrderItemWhereInput => ({
  type: OrderItemType.NEW_ESIM,
  status: { in: [FulfilmentStatus.PENDING, FulfilmentStatus.PROCESSING] },
  esim: null,
  order: { userId, status: { in: [OrderStatus.PAID, OrderStatus.PARTIALLY_FULFILLED] } },
});

function destination(plan: Plan) {
  const country = plan.countries[0]?.country;
  return {
    countryName: planDestination(plan),
    code: country?.airportCode ?? country?.isoCode ?? (plan.coverage === "GLOBAL" ? "GLB" : "REG"),
    flagCode: plan.coverage === "COUNTRY" && country ? country.isoCode.toLowerCase() : null,
  };
}

function summary(id: string, plan: Plan, status: EsimStatus, dataUsedMb: number, expiresAt: Date | null): EsimSummary {
  const { countryName, code, flagCode } = destination(plan);
  return {
    id,
    countryName,
    code,
    flagCode,
    tone: toneFor(countryName),
    planName: humanize(plan.tier),
    dataTotalMb: plan.dataMb,
    dataUsedMb,
    validityDays: plan.validityDays,
    status,
    expiresAt,
  };
}

const esimSummary = (esim: EsimRow) =>
  summary(esim.id, esim.orderItem.plan, esim.status, esim.dataUsedMb, esim.expiresAt);
const pendingSummary = (item: PendingItem) =>
  summary(`${PENDING_PREFIX}${item.id}`, item.plan, EsimStatus.PROVISIONING, 0, null);

export async function getEsims(userId: string): Promise<EsimSummary[]> {
  const [esims, pending] = await Promise.all([
    db.esim.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, select: esimSelect }),
    db.orderItem.findMany({ where: pendingItemsWhere(userId), orderBy: { createdAt: "desc" }, select: pendingItemSelect }),
  ]);
  return [...pending.map(pendingSummary), ...esims.map(esimSummary)];
}

export async function getEsim(userId: string, id: string): Promise<EsimDetail | null> {
  if (id.startsWith(PENDING_PREFIX)) {
    const item = await db.orderItem.findFirst({
      where: { id: id.slice(PENDING_PREFIX.length), ...pendingItemsWhere(userId) },
      select: pendingItemSelect,
    });
    if (!item) return null;
    return detail(pendingSummary(item), item.plan, item.order, item.unitPriceMinor, null);
  }
  const esim = await db.esim.findFirst({ where: { id, userId }, select: esimSelect });
  if (!esim) return null;
  return detail(esimSummary(esim), esim.orderItem.plan, esim.orderItem.order, esim.orderItem.unitPriceMinor, esim);
}

function detail(
  base: EsimSummary,
  plan: Plan,
  order: OrderRef,
  priceMinor: number,
  esim: EsimRow | null,
): EsimDetail {
  return {
    ...base,
    iccid: esim?.iccid ?? null,
    lpaString: esim?.lpaString ?? null,
    providerName: plan.provider.name,
    orderNumber: order.orderNumber,
    purchasedAt: order.createdAt,
    installedOn: null,
    usageUpdatedAt: esim && esim.status !== EsimStatus.READY ? esim.updatedAt : null,
    history: [
      {
        id: `${base.id}-purchase`,
        kind: "PURCHASE",
        dataMb: plan.dataMb ?? 0,
        createdAt: order.createdAt,
        orderNumber: order.orderNumber,
        amountMinor: priceMinor,
        currency: order.currency,
        invoiceUrl: invoiceUrl(order),
      },
    ],
    // Top-ups aren't sold on the site yet.
    topUpOptions: [],
  };
}

/** Orders the customer sees: unpaid checkouts they walked away from aren't orders to them. */
const customerOrdersWhere = (userId: string): Prisma.OrderWhereInput => ({
  userId,
  status: { notIn: [OrderStatus.PENDING, OrderStatus.CANCELLED] },
});

const orderSummarySelect = {
  id: true,
  orderNumber: true,
  createdAt: true,
  status: true,
  totalMinor: true,
  currency: true,
  items: { orderBy: { createdAt: "asc" }, select: { type: true, plan: { select: planSummarySelect } } },
} satisfies Prisma.OrderSelect;

function orderSummary(order: Prisma.OrderGetPayload<{ select: typeof orderSummarySelect }>): OrderSummary {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    item: order.items[0] ? planLabel(order.items[0].plan) : "—",
    status: order.status,
    totalMinor: order.totalMinor,
    currency: order.currency,
    invoiceUrl: invoiceUrl(order),
  };
}

/** The customer's latest orders, newest first. */
export async function getRecentOrders(userId: string, take = 5): Promise<OrderSummary[]> {
  const orders = await db.order.findMany({
    where: customerOrdersWhere(userId),
    orderBy: { createdAt: "desc" },
    take,
    select: orderSummarySelect,
  });
  return orders.map(orderSummary);
}

/** All the customer's orders, newest first, a page at a time. */
export async function listOrders(userId: string, page: PaginationQuery): Promise<Paginated<OrderSummary>> {
  const where = customerOrdersWhere(userId);
  const [orders, total] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: "desc" }, select: orderSummarySelect, ...toSkipTake(page) }),
    db.order.count({ where }),
  ]);
  return { items: orders.map(orderSummary), total, ...page };
}

/** One of the customer's orders with its eSIMs; someone else's order reads as null. */
export async function getOrder(userId: string, id: string): Promise<OrderDetail | null> {
  const order = await db.order.findFirst({
    where: { id, ...customerOrdersWhere(userId) },
    select: {
      ...orderSummarySelect,
      email: true,
      items: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          type: true,
          status: true,
          unitPriceMinor: true,
          plan: { select: planSelect },
          esim: { select: { id: true, iccid: true, lpaString: true, status: true } },
        },
      },
    },
  });
  if (!order) return null;
  return {
    ...orderSummary(order),
    email: order.email,
    items: order.items.map((item) => {
      const { countryName, flagCode } = destination(item.plan);
      return {
        id: item.id,
        label: planLabel(item.plan),
        countryName,
        flagCode,
        dataTotalMb: item.plan.dataMb,
        validityDays: item.plan.validityDays,
        priceMinor: item.unitPriceMinor,
        status: item.status,
        esim: item.esim,
      };
    }),
  };
}

export function getPopularDestinations(): DestinationShortcut[] {
  return POPULAR_DESTINATIONS;
}
