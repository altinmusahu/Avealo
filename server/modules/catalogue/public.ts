import "server-only";
import { planNetworks, type CatalogueEntry, type PlanOption } from "@/lib/catalogue";
import { SHOP_CURRENCY } from "./import";

const cents = (price: string) => Math.round(Number(price) * 100);

/** What the catalogue API sends. Fields are listed one by one, so nothing internal can slip in later. */
export const publicEntry = (entry: CatalogueEntry) => ({
  slug: entry.slug,
  name: entry.name,
  /** ISO country code for a country; null otherwise. */
  countryCode: entry.kind === "country" ? entry.code : null,
  kind: entry.kind,
  region: entry.region,
  countries: entry.coverage?.length ?? 1,
  fromPriceMinor: entry.priceFrom ? cents(entry.priceFrom) : null,
  currency: SHOP_CURRENCY,
});

export const publicPlan = (plan: PlanOption) => ({
  id: plan.id,
  name: plan.details?.name ?? null,
  dataMb: plan.dataGb === null ? null : Math.round(plan.dataGb * 1024),
  validityDays: plan.validityDays,
  includesCalls: plan.details?.kind === "number",
  networks: planNetworks(plan),
  priceMinor: cents(plan.price),
  currency: SHOP_CURRENCY,
});
