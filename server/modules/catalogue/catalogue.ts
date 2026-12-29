import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { CATALOGUE, findEntry, type CatalogueEntry, type CoverageCountry, type PlanOption } from "@/lib/catalogue";
import { db } from "@/lib/db";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { countryName } from "./countries";
import { coverageKey, destinationFor, type Destination } from "./destinations";
import { SHOP_CURRENCY } from "./import";

/** Prices and coverage come from the database; the worker keeps it in step with Keepgo. */
const TTL_MS = 60_000;

/** A length we choose not to sell, as a plan or a top-up, whatever Keepgo offers. */
export const UNSOLD_DAYS = 14;

/** Plans customers can see. Nothing outside this filter can be opened or bought. */
export const onSaleWhere = {
  archivedAt: null,
  withdrawnAt: null,
  saleBlocked: false,
  bundle: { isActive: true, isEsim: true, kycRequired: false },
  prices: { some: { currency: SHOP_CURRENCY } },
  // null (no expiry) is named because SQL's "not 14" alone would leave it out.
  OR: [{ validityDays: null }, { validityDays: { not: UNSOLD_DAYS } }],
} satisfies Prisma.PlanWhereInput;

/** What a customer may know about a plan, and when it changed. No cost, supplier or bundle id: keep it that way. */
const publicPlanSelect = {
  slug: true,
  dataMb: true,
  validityDays: true,
  voiceMinutes: true,
  smsCount: true,
  updatedAt: true,
  prices: { where: { currency: SHOP_CURRENCY }, select: { amountMinor: true } },
} satisfies Prisma.PlanSelect;

type DestinationPlans = {
  entry: CatalogueEntry;
  plans: PlanOption[];
  /** The latest change to a plan or price on the page. The hourly sync leaves plans that stayed the same alone. */
  updatedAt: Date;
};

/** Every destination with its plans, built from the bundles on sale. */
export async function loadDestinations(client: PrismaClient): Promise<DestinationPlans[]> {
  const bundles = await client.bundle.findMany({
    where: { isActive: true, isEsim: true, kycRequired: false },
    orderBy: { id: "asc" },
    select: {
      id: true,
      countryCodes: true,
      networks: true,
      hasNumber: true,
      plans: { where: onSaleWhere, select: publicPlanSelect },
    },
  });

  const groups = new Map<string, typeof bundles>();
  for (const bundle of bundles) {
    if (bundle.plans.length === 0 || bundle.countryCodes.length === 0) continue;
    const key = coverageKey(bundle.countryCodes);
    groups.set(key, [...(groups.get(key) ?? []), bundle]);
  }

  const destinations = [...groups.values()].map((group) => {
    const codes = group[0].countryCodes;
    const destination = destinationFor(group.map((bundle) => bundle.id), codes);
    const plans = cheapestPlans(
      group.flatMap((bundle) => {
        const networks = networksByCountry(bundle.networks);
        return bundle.plans.map((plan) => toOption(plan, bundle.hasNumber, networks));
      }),
    );
    const updatedAt = new Date(Math.max(...group.flatMap((bundle) => bundle.plans.map((plan) => plan.updatedAt.getTime()))));
    return { entry: toEntry(destination, codes, group.map((bundle) => bundle.networks), plans), plans, updatedAt };
  });
  const slugs = new Set(destinations.map(({ entry }) => entry.slug));
  if (slugs.size !== destinations.length) throw new Error("Two destinations share a slug; check catalogue/destinations.ts");
  return destinations.sort((a, b) => a.entry.rank - b.entry.rank);
}

type PublicPlan = Prisma.PlanGetPayload<{ select: typeof publicPlanSelect }>;

function toOption(plan: PublicPlan, hasNumber: boolean, networks: Record<string, string[]>): PlanOption {
  const data = plan.dataMb === null ? "Unlimited data" : plan.dataMb < 1024 ? `${plan.dataMb} MB` : `${plan.dataMb / 1024} GB`;
  const validity = plan.validityDays === null ? "no expiry" : `${plan.validityDays} ${plan.validityDays === 1 ? "day" : "days"}`;
  return {
    id: plan.slug,
    dataGb: plan.dataMb === null ? null : plan.dataMb / 1024,
    validityDays: plan.validityDays,
    price: (plan.prices[0].amountMinor / 100).toFixed(2),
    details: {
      name: `${data}, ${validity}${hasNumber ? ", calls & SMS" : ""}`,
      kind: hasNumber ? "number" : "data",
      networks,
      hotspot: null,
      fairUse: null,
      terms: [],
    },
  };
}

/** Several bundles can cover one country. For the same data, days and calls, only the cheapest is offered. */
function cheapestPlans(plans: PlanOption[]) {
  const best = new Map<string, PlanOption>();
  for (const plan of plans) {
    const key = `${plan.dataGb}:${plan.validityDays}:${plan.details?.kind}`;
    const current = best.get(key);
    if (!current || Number(plan.price) < Number(current.price)) best.set(key, plan);
  }
  const last = Number.MAX_SAFE_INTEGER;
  return [...best.values()].sort(
    (a, b) =>
      (a.dataGb ?? last) - (b.dataGb ?? last) ||
      (a.validityDays ?? last) - (b.validityDays ?? last) ||
      Number(a.price) - Number(b.price),
  );
}

function networksByCountry(networks: Prisma.JsonValue): Record<string, string[]> {
  if (!networks || typeof networks !== "object" || Array.isArray(networks)) return {};
  return Object.fromEntries(
    Object.entries(networks).flatMap(([code, names]) => (Array.isArray(names) && names.length ? [[code, names.map(String)]] : [])),
  );
}

function networksIn(code: string, sources: Prisma.JsonValue[]): string[] {
  const names = sources.flatMap((source) => {
    const list = source && typeof source === "object" && !Array.isArray(source) ? source[code] : null;
    return Array.isArray(list) ? list.map(String) : [];
  });
  return [...new Set(names)];
}

function toEntry(destination: Destination, codes: string[], networks: Prisma.JsonValue[], plans: PlanOption[]): CatalogueEntry {
  const { slug, name, region, kind, code, tagline, order } = destination;
  // Order, photos' pins and airport codes come from the hand-written entries where there is one.
  const sample = CATALOGUE.find((entry) => (kind === "country" ? entry.kind === "country" && entry.code === code : entry.slug === slug));
  const coverage: CoverageCountry[] = codes
    .map((iso) => ({ code: iso, name: countryName(iso), status: "covered" as const, networks: networksIn(iso, networks) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return {
    slug,
    name,
    code,
    region,
    kind,
    heroCode: sample?.heroCode,
    pins: sample?.pins,
    tagline,
    rank: kind === "country" ? (sample?.rank ?? 100) : order === 0 ? 0.5 : 50 + order,
    priceFrom: Math.min(...plans.map((plan) => Number(plan.price))).toFixed(2),
    countryCount: kind === "country" ? undefined : String(codes.length),
    coverage,
  };
}

let cached: { at: number; destinations: Promise<DestinationPlans[]> } | null = null;

function destinations() {
  if (!cached || Date.now() - cached.at > TTL_MS) {
    const entry = { at: Date.now(), destinations: loadDestinations(db) };
    // A failed read isn't kept, so the next visitor tries again.
    entry.destinations.catch(() => {
      if (cached === entry) cached = null;
    });
    cached = entry;
  }
  return cached.destinations;
}

/** The destinations on sale. `unavailable` when there are none, or the database can't be read. */
export const getCatalogue = cache(async (): Promise<{ entries: CatalogueEntry[]; unavailable: boolean }> => {
  await connection();
  try {
    const entries = (await destinations()).map(({ entry }) => entry);
    return { entries, unavailable: entries.length === 0 };
  } catch (error) {
    console.error("Catalogue unavailable:", error);
    return { entries: [], unavailable: true };
  }
});

/**
 * The same destinations with the date of their last change, for the sitemap.
 * Throws when there are none or they can't be read: a fault must not tell
 * search engines that every destination is gone.
 */
export async function getDatedDestinations(): Promise<Pick<DestinationPlans, "entry" | "updatedAt">[]> {
  await connection();
  const found = await destinations();
  if (found.length === 0) throw new Error("No destinations on sale");
  return found;
}

/** A destination's plans; null when they couldn't be loaded. */
export async function getPlans(entry: Pick<CatalogueEntry, "slug">): Promise<PlanOption[] | null> {
  await connection();
  try {
    const found = (await destinations()).find((destination) => destination.entry.slug === entry.slug);
    return found?.plans ?? [];
  } catch (error) {
    console.error("Plans unavailable:", error);
    return null;
  }
}

/** The destination and plan a checkout link names, only if that destination really sells it. */
export async function findPlan(slug: string, planId: string) {
  const { entries } = await getCatalogue();
  const entry = findEntry(slug, entries);
  const plan = entry && (await getPlans(entry))?.find((option) => option.id === planId);
  return entry && plan ? { entry, plan } : null;
}
