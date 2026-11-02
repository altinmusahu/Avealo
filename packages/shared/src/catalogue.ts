import { z } from "zod";
import { currencySchema, planCoverageSchema, planTierSchema, type Currency } from "./enums.ts";

const slug = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase letters, digits and dashes");
const minorAmount = z.number().int().min(0).max(10_000_000);

/** Lowest retail price per currency, in minor units. A currency is absent when no plan is priced in it. */
export const fromPricesSchema = z.partialRecord(currencySchema, z.number().int());
export type FromPrices = Partial<Record<Currency, number>>;

export const priceSchema = z.object({ currency: currencySchema, amountMinor: z.number().int() });
export type Price = z.infer<typeof priceSchema>;

// ── Public DTOs ──────────────────────────────────────────────────────────────

export const regionSummarySchema = z.object({ slug: z.string(), name: z.string() });

export const countrySummarySchema = z.object({
  isoCode: z.string(),
  slug: z.string(),
  name: z.string(),
  airportCode: z.string().nullable(),
  cityLabel: z.string().nullable(),
  region: regionSummarySchema.nullable(),
  fromPrices: fromPricesSchema,
});
export type CountrySummary = z.infer<typeof countrySummarySchema>;

export const regionDestinationSchema = regionSummarySchema.extend({
  countryCount: z.number().int(),
  fromPrices: fromPricesSchema,
});

export const destinationsSchema = z.object({
  countries: z.array(countrySummarySchema),
  regions: z.array(regionDestinationSchema),
});
export type Destinations = z.infer<typeof destinationsSchema>;

export const planSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  tier: planTierSchema,
  coverage: planCoverageSchema,
  dataMb: z.number().int().nullable(),
  validityDays: z.number().int(),
  isFeatured: z.boolean(),
  isTopUpAvailable: z.boolean(),
  prices: z.array(priceSchema),
});
export type PlanDto = z.infer<typeof planSchema>;

export const planDetailSchema = planSchema.extend({
  countries: z.array(z.object({ isoCode: z.string(), slug: z.string(), name: z.string() })),
});
export type PlanDetailDto = z.infer<typeof planDetailSchema>;

export const destinationDetailSchema = countrySummarySchema.omit({ fromPrices: true }).extend({
  plans: z.array(planSchema),
});
export type DestinationDetail = z.infer<typeof destinationDetailSchema>;

export const slugParamsSchema = z.object({ slug: z.string().min(1).max(80) });

// ── Admin inputs ─────────────────────────────────────────────────────────────

export const createRegionBodySchema = z.object({ slug, name: z.string().trim().min(1).max(80) });
export const updateRegionBodySchema = createRegionBodySchema.partial();

export const createCountryBodySchema = z.object({
  isoCode: z
    .string()
    .trim()
    .length(2)
    .transform((value) => value.toUpperCase()),
  slug,
  name: z.string().trim().min(1).max(80),
  airportCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, "3-letter IATA code")
    .transform((value) => value.toUpperCase())
    .nullable()
    .optional(),
  cityLabel: z.string().trim().min(1).max(80).nullable().optional(),
  regionId: z.string().min(1).nullable().optional(),
  isActive: z.boolean().optional(),
});
export const updateCountryBodySchema = createCountryBodySchema.partial();

export const createPlanBodySchema = z.object({
  slug,
  name: z.string().trim().min(1).max(120),
  tier: planTierSchema,
  coverage: planCoverageSchema,
  dataMb: z.number().int().positive().nullable(),
  validityDays: z.number().int().min(1).max(3650),
  /** Defaults to the active provider (ESIM_PROVIDER). */
  providerId: z.string().min(1).optional(),
  providerPackageCode: z.string().trim().min(1).max(120),
  costMinor: minorAmount,
  costCurrency: currencySchema,
  isTopUpAvailable: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  countryIds: z.array(z.string().min(1)).min(1).max(300),
  prices: z
    .array(z.object({ currency: currencySchema, amountMinor: minorAmount.min(1) }))
    .optional(),
});
export const updatePlanBodySchema = createPlanBodySchema
  .omit({ prices: true, providerId: true })
  .partial();

export const adminPlansQuerySchema = z.object({
  countryId: z.string().min(1).optional(),
  active: z.enum(["true", "false"]).optional(),
});

export const planPriceParamsSchema = z.object({ id: z.string().min(1), currency: currencySchema });
export const setPlanPriceBodySchema = z.object({ amountMinor: minorAmount.min(1) });

const couponFields = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "letters, digits, - and _")
    .transform((value) => value.toUpperCase()),
  percentOff: z.number().int().min(1).max(100).nullable().optional(),
  amountOffMinor: minorAmount.min(1).nullable().optional(),
  currency: currencySchema.nullable().optional(),
  maxRedemptions: z.number().int().min(1).nullable().optional(),
  validFrom: z.coerce.date().nullable().optional(),
  validUntil: z.coerce.date().nullable().optional(),
  isActive: z.boolean().optional(),
});

type CouponShape = Partial<z.infer<typeof couponFields>>;

/** Shared business rules for a coupon's final state (create, or existing merged with an update). */
export function couponRuleIssues(coupon: CouponShape): string[] {
  const issues: string[] = [];
  const hasPercent = coupon.percentOff != null;
  const hasAmount = coupon.amountOffMinor != null;
  if (hasPercent === hasAmount) issues.push("set exactly one of percentOff or amountOffMinor");
  if (hasAmount && coupon.currency == null) issues.push("currency is required with amountOffMinor");
  if (hasPercent && coupon.currency != null) issues.push("currency only applies to amountOffMinor");
  if (coupon.validFrom && coupon.validUntil && coupon.validFrom >= coupon.validUntil) {
    issues.push("validFrom must be before validUntil");
  }
  return issues;
}

export const createCouponBodySchema = couponFields.superRefine((coupon, ctx) => {
  for (const message of couponRuleIssues(coupon)) ctx.addIssue({ code: "custom", message });
});
export const updateCouponBodySchema = couponFields.omit({ code: true }).partial();

export const couponSchema = z.object({
  id: z.string(),
  code: z.string(),
  percentOff: z.number().int().nullable(),
  amountOffMinor: z.number().int().nullable(),
  currency: currencySchema.nullable(),
  maxRedemptions: z.number().int().nullable(),
  timesRedeemed: z.number().int(),
  validFrom: z.iso.datetime().nullable(),
  validUntil: z.iso.datetime().nullable(),
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type CouponDto = z.infer<typeof couponSchema>;

// ── Admin DTOs (include cost / provider data — never returned by public endpoints) ──

export const adminRegionSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  createdAt: z.iso.datetime(),
});

export const adminCountrySchema = z.object({
  id: z.string(),
  isoCode: z.string(),
  slug: z.string(),
  name: z.string(),
  airportCode: z.string().nullable(),
  cityLabel: z.string().nullable(),
  regionId: z.string().nullable(),
  isActive: z.boolean(),
});

export const adminPlanSchema = planDetailSchema.extend({
  providerId: z.string(),
  providerPackageCode: z.string(),
  costMinor: z.number().int(),
  costCurrency: currencySchema,
  isActive: z.boolean(),
  sortOrder: z.number().int(),
  countries: z.array(
    z.object({ id: z.string(), isoCode: z.string(), slug: z.string(), name: z.string() }),
  ),
});
export type AdminPlanDto = z.infer<typeof adminPlanSchema>;
