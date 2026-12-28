import { z } from "zod";
import { CURRENCIES } from "@/lib/currency";
import {
  Currency,
  EsimStatus,
  FulfilmentState,
  OrderSource,
  OrderStatus,
  PlanCoverage,
  SupplierRefundStatus,
  SupportStatus,
  UserRole,
  WebhookSource,
  WebhookStatus,
} from "@/lib/generated/prisma/enums";

// ─── Page filters (read from the URL) ───────────────────────────────────────
// Every field falls back instead of failing: a hand-edited URL shows the
// unfiltered page rather than an error.

const text = z.string().trim().min(1).max(200).optional().catch(undefined);
const page = z.coerce.number().int().min(1).max(10_000).catch(1);
const id = z.string().min(1).max(64).optional().catch(undefined);

export const overviewQuery = z.object({
  range: z.enum(["7", "30", "90"]).catch("30").transform(Number),
  currency: z.enum(Currency).catch(Currency.USD),
});

/** "ATTENTION" = failed, partially fulfilled, or waiting on 3-D Secure. */
export const ordersQuery = z.object({
  q: text,
  status: z.union([z.enum(OrderStatus), z.literal("ATTENTION")]).optional().catch(undefined),
  source: z.enum(OrderSource).optional().catch(undefined),
  currency: z.enum(Currency).optional().catch(undefined),
  page,
  id,
});

export const esimsQuery = z.object({
  q: text,
  status: z.enum(EsimStatus).optional().catch(undefined),
  provider: text,
  page,
});

/** "ATTENTION" = waiting for a decision or a balance top-up. */
export const fulfilmentsQuery = z.object({
  q: text,
  status: z.union([z.enum(FulfilmentState), z.literal("ATTENTION")]).optional().catch(undefined),
  page,
  id,
});

export const customersQuery = z.object({
  q: text,
  role: z.enum(UserRole).optional().catch(undefined),
  email: z.enum(["verified", "unverified"]).optional().catch(undefined),
  page,
  id,
});

export const plansQuery = z.object({
  q: text,
  coverage: z.enum(PlanCoverage).optional().catch(undefined),
  archived: z.enum(["1"]).optional().catch(undefined),
  page,
  id,
});

export const webhooksQuery = z.object({
  source: z.enum(WebhookSource).optional().catch(undefined),
  status: z.enum(WebhookStatus).optional().catch(undefined),
  page,
  id,
});

export const supportQuery = z.object({
  status: z.enum(SupportStatus).catch(SupportStatus.OPEN),
  page,
  id,
});

export type OverviewQuery = z.output<typeof overviewQuery>;
export type OrdersQuery = z.output<typeof ordersQuery>;
export type FulfilmentsQuery = z.output<typeof fulfilmentsQuery>;
export type EsimsQuery = z.output<typeof esimsQuery>;
export type CustomersQuery = z.output<typeof customersQuery>;
export type PlansQuery = z.output<typeof plansQuery>;
export type WebhooksQuery = z.output<typeof webhooksQuery>;
export type SupportQuery = z.output<typeof supportQuery>;

/** Next's searchParams → a flat object (first value wins, empty strings dropped). */
export function readSearchParams<S extends z.ZodType>(
  schema: S,
  searchParams: Record<string, string | string[] | undefined>,
): z.output<S> {
  const flat: Record<string, string> = {};
  for (const [key, value] of Object.entries(searchParams)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first) flat[key] = first;
  }
  return schema.parse(flat);
}

// ─── Mutations (request bodies) ─────────────────────────────────────────────

export const adminIdParams = z.object({ id: z.string().min(1).max(64) });

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));
const minor = z.number().int().min(0).max(100_000_000);

/** Admin orders are complimentary (no charge): support credits, replacements, partners. */
export const createOrderSchema = z
  .object({
    email,
    planId: z.string().min(1, "Choose a plan"),
    currency: z.enum(CURRENCIES),
  })
  .strict();

export const refundSchema = z
  .object({
    amountMinor: z.number().int().min(1, "Enter an amount").max(100_000_000),
    reason: z.enum(["requested_by_customer", "duplicate", "fraudulent"]),
  })
  .strict();

export const updateCustomerSchema = z.object({ role: z.enum(UserRole) }).strict();

const basisPoints = z.number().int().min(0).max(100_000);

export const updatePlanSchema = z
  .object({
    isFeatured: z.boolean(),
    archived: z.boolean(),
    /** A fixed USD price in cents; null goes back to cost plus markup. */
    priceOverrideMinor: z.number().int().min(1, "Enter a price").max(100_000_000).nullable(),
    /** Sell even when cost and payment fees are higher than the price. */
    allowBelowCost: z.boolean(),
    /** Markup for the plan's whole bundle, in basis points; null uses the shop's. */
    bundleMarkupBps: basisPoints.nullable(),
  })
  .partial()
  .strict();

export const settingsSchema = z
  .object({
    markupBps: basisPoints,
    paymentFeeBps: z.number().int().min(0).max(5000),
    paymentFeeMinor: minor,
    lowBalanceMinor: minor,
    alertEmail: email.nullable(),
  })
  .strict();

export const fulfilmentActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["recheck", "retry", "fail"]) }).strict(),
  // Buys a second time, so the browser must say so explicitly.
  z.object({ action: z.literal("order-again"), confirm: z.literal(true) }).strict(),
  z.object({ action: z.literal("attach"), iccid: z.string().trim().regex(/^[\d ]{15,30}$/, "Enter the ICCID") }).strict(),
]);

const reason = z.string().trim().min(3, "Say why").max(500);
export const esimActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["refresh", "restore"]) }).strict(),
  z.object({ action: z.literal("block"), reason }).strict(),
  z.object({ action: z.literal("supplier-refund"), reason, installed: z.boolean() }).strict(),
]);

export const supplierRefundSchema = z
  .object({ status: z.enum(SupplierRefundStatus), note: z.string().trim().max(500).optional() })
  .strict();

export const createCouponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9_-]{3,32}$/, "3–32 letters, numbers, dashes or underscores"),
    type: z.enum(["percent", "amount"]),
    /** Percent (1–100) or an amount in EUR cents. */
    value: z.number().int().min(1, "Enter a discount"),
    maxRedemptions: z.number().int().min(1).max(10_000_000).nullable(),
    /** YYYY-MM-DD; the coupon works through the end of that day (UTC). */
    expiresOn: z.iso.date().nullable(),
  })
  .strict()
  .refine((c) => c.type !== "percent" || c.value <= 100, {
    message: "Between 1 and 100",
    path: ["value"],
  });

export type CreateOrderInput = z.output<typeof createOrderSchema>;
export type RefundInput = z.output<typeof refundSchema>;
export type UpdatePlanInput = z.output<typeof updatePlanSchema>;
export type SettingsInput = z.output<typeof settingsSchema>;
export type EsimActionInput = z.output<typeof esimActionSchema>;
export type SupplierRefundInput = z.output<typeof supplierRefundSchema>;
export type CreateCouponInput = z.output<typeof createCouponSchema>;
