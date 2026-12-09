import { z } from "zod";
import {
  Currency,
  EsimStatus,
  OrderSource,
  OrderStatus,
  PlanCoverage,
  PlanTier,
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
  currency: z.enum(Currency).catch(Currency.EUR),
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
    currency: z.enum(Currency),
  })
  .strict();

export const refundSchema = z
  .object({
    amountMinor: z.number().int().min(1, "Enter an amount").max(100_000_000),
    reason: z.enum(["requested_by_customer", "duplicate", "fraudulent"]),
  })
  .strict();

export const updateCustomerSchema = z.object({ role: z.enum(UserRole) }).strict();

const pricesSchema = z
  .object({
    EUR: minor,
    USD: minor.nullable(),
    GBP: minor.nullable(),
    CHF: minor.nullable(),
  })
  .partial()
  .refine((prices) => prices.EUR === undefined || prices.EUR > 0, {
    message: "The EUR price must be above zero",
    path: ["EUR"],
  });

export const updatePlanSchema = z
  .object({
    isFeatured: z.boolean(),
    archived: z.boolean(),
    prices: pricesSchema,
  })
  .partial()
  .strict();

export const createPlanSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes"),
    tier: z.enum(PlanTier),
    coverage: z.enum(PlanCoverage),
    /** null = unlimited */
    dataMb: z.number().int().min(1).max(10_000_000).nullable(),
    validityDays: z.number().int().min(1).max(3650),
    providerId: z.string().min(1, "Choose a provider"),
    providerPackageCode: z.string().trim().min(1, "Enter the provider's package code").max(100),
    costMinor: minor,
    countryCodes: z
      .array(z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Use 2-letter ISO codes"))
      .max(250),
    eurPriceMinor: z.number().int().min(1, "Enter a EUR price").max(100_000_000),
    isFeatured: z.boolean().default(false),
  })
  .strict()
  .refine((plan) => plan.coverage === "GLOBAL" || plan.countryCodes.length > 0, {
    message: "Add at least one country",
    path: ["countryCodes"],
  })
  .refine((plan) => plan.coverage !== "COUNTRY" || plan.countryCodes.length === 1, {
    message: "A country plan covers exactly one country",
    path: ["countryCodes"],
  });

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
export type CreatePlanInput = z.output<typeof createPlanSchema>;
export type CreateCouponInput = z.output<typeof createCouponSchema>;
