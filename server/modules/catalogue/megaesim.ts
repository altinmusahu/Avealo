import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { z } from "zod";
import { CATALOGUE, findEntry, type CatalogueEntry, type PlanOption, type RegionId } from "@/lib/catalogue";

const BASE_URL = "https://megaesim.com/api/v1/partner/";

/**
 * The MegaEsim key from the environment. Surrounding quotes are dropped: a .env
 * file strips them, but hosting dashboards (Railway, Vercel…) keep them as part
 * of the value, which MegaEsim then rejects.
 */
export function megaEsimKey() {
  return process.env.MEGAESIM_API_KEY?.trim().replace(/^(["'])(.*)\1$/, "$2").trim() || undefined;
}
const REVALIDATE_SECONDS = 3600;
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const amount = z.union([z.number(), z.string().regex(/^\d+(?:\.\d+)?$/).transform(Number)]).pipe(z.number().nonnegative());

const countrySchema = z.object({
  name: z.string(),
  slug,
  iso: z.string().regex(/^[A-Za-z]{2}$/),
  continent: z.string().nullish(),
});

const regionSchema = z.object({
  name: z.string(),
  slug,
  country_count: amount,
  country_codes: z.array(z.string().regex(/^[A-Za-z]{2}$/)).optional(),
});

const planSchema = z.object({
  plan_id: z.string().regex(/^[PR]\d+$/),
  name: z.string(),
  plan_kind: z.enum(["data", "number"]),
  data_gb: amount.nullable(),
  validity_days: amount.pipe(z.number().int().positive()),
  is_unlimited: z.boolean(),
  network_type: z.string().nullish(),
  supports_hotspot: z.boolean().nullish(),
  fup_note: z.string().nullish(),
  terms: z.array(z.string()).nullish(),
  retail_price: amount,
  currency: z.literal("USD"),
});

const countriesSchema = z.union([z.array(countrySchema), z.object({ countries: z.array(countrySchema) }).transform(({ countries }) => countries)]);
const regionsSchema = z.union([z.array(regionSchema), z.object({ regions: z.array(regionSchema) }).transform(({ regions }) => regions)]);
const plansSchema = z.union([z.array(planSchema), z.object({ plans: z.array(planSchema) }).transform(({ plans }) => plans)]);

const CONTINENTS: Record<string, RegionId> = {
  europe: "europe",
  asia: "asia-pacific",
  asiapacific: "asia-pacific",
  northamerica: "americas",
  southamerica: "americas",
  centralamerica: "americas",
  caribbean: "americas",
  latinamerica: "americas",
  americas: "americas",
  africa: "africa",
  middleeast: "middle-east",
  oceania: "oceania",
};

const REGIONAL_GROUPS: Record<string, RegionId> = {
  "asia-14": "asia-pacific",
  "australia-new-zealand": "oceania",
  "central-asia": "asia-pacific",
  "china-hong-kong-macao": "asia-pacific",
  "japan-south-korea": "asia-pacific",
  "middle-east-5": "middle-east",
  "south-asia": "asia-pacific",
  "southeast-asia": "asia-pacific",
};

async function request<T>(path: string, key: string, schema: z.ZodType<T>): Promise<T> {
  const response = await fetch(new URL(path, BASE_URL), {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${key}`,
      "User-Agent": "Avealo/0.1",
    },
    redirect: "error",
    signal: AbortSignal.timeout(20_000),
    next: { revalidate: REVALIDATE_SECONDS },
  }).catch(() => {
    throw new Error(`MegaEsim request failed for ${path}`);
  });
  if (!response.ok) throw new Error(`MegaEsim ${path} returned HTTP ${response.status}`);
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new Error(`MegaEsim ${path} returned an unexpected catalog response`);
  return parsed.data;
}

async function loadEntries(key: string): Promise<CatalogueEntry[]> {
  const [countries, regions] = await Promise.all([
    request("catalogue/countries", key, countriesSchema),
    request("catalogue/regions", key, regionsSchema),
  ]);
  const countryNames = new Map(countries.map((country) => [country.iso.toUpperCase(), country.name]));
  const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
  const reserved = new Set(["countries", "regions", "global"]);
  const entries: CatalogueEntry[] = countries.map((country, index) => {
    const code = country.iso.toUpperCase();
    const sample = CATALOGUE.find((entry) => entry.kind === "country" && entry.code === code);
    const continent = country.continent?.toLowerCase().replace(/[^a-z]/g, "") ?? "";
    return {
      slug: sample?.slug ?? (reserved.has(country.slug) ? `country-${country.slug}` : country.slug),
      name: sample?.name ?? country.name,
      code,
      kind: "country",
      region: sample?.region ?? CONTINENTS[continent] ?? "worldwide",
      rank: sample?.rank ?? 100 + index,
      priceFrom: null,
      providerSlug: country.slug,
    };
  });
  for (const [index, region] of regions.entries()) {
    const canonicalSlug = region.slug === "europe" ? "europe-plus" : region.slug;
    const sample = findEntry(canonicalSlug);
    const global = /^(global|worldwide)(-|$)/.test(region.slug);
    entries.push({
      slug: (!global && reserved.has(canonicalSlug)) || entries.some((entry) => entry.slug === canonicalSlug)
        ? `region-${region.slug}` : canonicalSlug,
      name: region.name,
      code: sample?.code ?? "",
      kind: global ? "global" : "super",
      region: sample?.region ?? REGIONAL_GROUPS[region.slug] ?? CONTINENTS[region.slug.replaceAll("-", "")] ?? "worldwide",
      rank: sample?.rank ?? 100 + index,
      priceFrom: null,
      countryCount: String(region.country_count),
      coverage: region.country_codes && [...new Set(region.country_codes.map((code) => code.toUpperCase()))].map((code) => ({
        code, name: countryNames.get(code) ?? regionNames.of(code) ?? code, status: "covered",
      })),
      providerSlug: region.slug,
    });
  }
  return entries;
}

export const getCatalogue = cache(async () => {
  const key = megaEsimKey();
  if (!key) return { entries: CATALOGUE, unavailable: false };

  await connection();
  try {
    return { entries: await loadEntries(key), unavailable: false };
  } catch (error) {
    console.error(error);
    return { entries: [], unavailable: true };
  }
});

export async function getMegaEsimPlans(entry: CatalogueEntry): Promise<PlanOption[] | null> {
  const key = megaEsimKey();
  if (!key || !entry.providerSlug) return null;

  const query = entry.kind === "country"
    ? new URLSearchParams({ country: entry.code })
    : new URLSearchParams({ region: entry.providerSlug });
  try {
    const plans = await request(`catalogue/plans?${query}`, key, plansSchema);
    return plans.map((plan) => ({
      id: plan.plan_id,
      dataGb: plan.is_unlimited ? null : plan.data_gb,
      validityDays: plan.validity_days,
      price: plan.retail_price.toFixed(2),
      details: {
        name: plan.name,
        kind: plan.plan_kind,
        network: plan.network_type ?? null,
        hotspot: plan.supports_hotspot ?? null,
        fairUse: plan.fup_note ?? null,
        terms: plan.terms ?? [],
      },
    }));
  } catch (error) {
    console.error(error);
    return null;
  }
}
