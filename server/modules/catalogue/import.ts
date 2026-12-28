import "server-only";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { Currency, PlanCoverage, PlanTier } from "@/lib/generated/prisma/enums";
import { countryName, countrySlug } from "./countries";
import { coverageKey, destinationFor, type Destination } from "./destinations";
import { pricePlan, type PricingRules } from "./pricing";
import { planSlug } from "./plan-id";
import { getSettings } from "./settings";

export const KEEPGO_PROVIDER = { slug: "keepgo", name: "Keepgo" };
/** We buy from Keepgo in US dollars and sell in US dollars. */
export const SHOP_CURRENCY = Currency.USD;

/** One way to buy a bundle: an amount of data for a number of days. */
export type SupplierOption = {
  /** null = unlimited */
  dataMb: number | null;
  /** `amount_mb` as the supplier lists it */
  supplierMb: number | null;
  /** null = never expires */
  validityDays: number | null;
  voiceMinutes: number | null;
  smsCount: number | null;
  costMinor: number;
};

/** A bundle from either source, the price list or Keepgo's API, in one shape. */
export type SupplierBundle = {
  id: number;
  name: string;
  bundleType: string;
  isEsim: boolean;
  isUnlimited: boolean;
  hasNumber: boolean;
  countryCodes: string[];
  unknownCountries: string[];
  /** null when the source doesn't say (Keepgo's list): what we have is kept, see networks.ts. */
  networks: Record<string, string[]> | null;
  privacyIp: string | null;
  /** What only the API knows; null when it came from a price list. */
  live: { kycRequired: boolean; blockTier: string | null; isAsync: boolean } | null;
  options: SupplierOption[];
};

export type ImportResult = {
  bundles: number;
  plansCreated: number;
  plansUpdated: number;
  plansWithdrawn: number;
  bundlesDeactivated: number;
  unknownCountries: string[];
};

const positive = (value: number | null) => value !== null && value > 0;

/** "339-1024mb-7d", "57-unlimited-7d", "219-1024mb-noexpiry": stable across syncs, unique per option. */
export function optionCode(bundleId: number, option: Pick<SupplierOption, "dataMb" | "validityDays" | "voiceMinutes" | "smsCount">) {
  const data = option.dataMb === null ? "unlimited" : `${option.dataMb}mb`;
  const validity = option.validityDays === null ? "noexpiry" : `${option.validityDays}d`;
  // Unlimited calls come as null or -1, and need no part of their own.
  const voice = positive(option.voiceMinutes) || positive(option.smsCount) ? `-${option.voiceMinutes ?? 0}v${option.smsCount ?? 0}s` : "";
  return `${bundleId}-${data}-${validity}${voice}`;
}


export const tierFor = (days: number | null) =>
  days === null || days > 15 ? PlanTier.NOMAD : days <= 7 ? PlanTier.WEEKEND : PlanTier.EXPLORER;

const coverageFor = (destination: Destination) =>
  destination.kind === "country" ? PlanCoverage.COUNTRY : destination.kind === "global" ? PlanCoverage.GLOBAL : PlanCoverage.REGIONAL;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Makes our catalogue match the supplier's: new bundles and options are added,
 * changed ones updated, missing ones taken off sale (never deleted, orders
 * refer to them), and every price recalculated. `complete` says the list is
 * everything the supplier sells; without it nothing is taken off sale.
 */
export async function importBundles(
  db: PrismaClient,
  bundles: SupplierBundle[],
  { complete }: { complete: boolean },
): Promise<ImportResult> {
  // An empty answer is a fault somewhere, not a supplier with nothing to sell.
  if (bundles.length === 0) throw new Error("The supplier list is empty; the catalogue was left as it is");

  const settings = await getSettings(db);
  const now = new Date();
  const provider = await db.provider.upsert({
    where: { slug: KEEPGO_PROVIDER.slug },
    create: KEEPGO_PROVIDER,
    update: {},
    select: { id: true },
  });

  const [knownBundles, knownPlans] = await Promise.all([
    db.bundle.findMany(),
    db.plan.findMany({ where: { providerId: provider.id }, include: { prices: { where: { currency: SHOP_CURRENCY } } } }),
  ]);
  const bundleById = new Map(knownBundles.map((bundle) => [bundle.id, bundle]));
  const planByCode = new Map(knownPlans.map((plan) => [plan.providerPackageCode, plan]));

  // Which bundles share a page decides the name customers see on their orders.
  const groups = new Map<string, number[]>();
  for (const bundle of bundles) {
    const key = coverageKey(bundle.countryCodes);
    groups.set(key, [...(groups.get(key) ?? []), bundle.id]);
  }

  const result: ImportResult = {
    bundles: bundles.length,
    plansCreated: 0,
    plansUpdated: 0,
    plansWithdrawn: 0,
    bundlesDeactivated: 0,
    unknownCountries: [...new Set(bundles.flatMap((bundle) => bundle.unknownCountries))],
  };

  await db.$transaction(
    async (tx) => {
      const countryIds = await ensureCountries(tx, bundles);
      const seen = new Set<string>();
      const newPlans: Prisma.PlanCreateManyInput[] = [];
      const newPrices = new Map<string, number>();
      const newCountries = new Map<string, string>();

      for (const bundle of bundles) {
        const known = bundleById.get(bundle.id);
        const countryCodes = [...bundle.countryCodes].sort();
        const data = {
          name: bundle.name,
          bundleType: bundle.bundleType,
          isEsim: bundle.isEsim,
          isUnlimited: bundle.isUnlimited,
          hasNumber: bundle.hasNumber,
          countryCodes,
          ...(bundle.networks && { networks: bundle.networks }),
          privacyIp: bundle.privacyIp,
          isActive: true,
          ...(bundle.live && { ...bundle.live, syncedAt: now }),
        };
        if (known) await tx.bundle.update({ where: { id: bundle.id }, data });
        else await tx.bundle.create({ data: { id: bundle.id, ...data } });
        // With a country we can't name, we don't know which page it belongs on.
        if (countryCodes.length === 0 || (countryCodes.length === 1 && bundle.unknownCountries.length > 0)) continue;

        const destination = destinationFor(groups.get(coverageKey(countryCodes)) ?? [bundle.id], countryCodes);
        for (const option of bundle.options) {
          const code = optionCode(bundle.id, option);
          if (seen.has(code)) continue;
          seen.add(code);
          const plan = planByCode.get(code);
          const priced = pricePlan(
            {
              costMinor: option.costMinor,
              priceOverrideMinor: plan?.priceOverrideMinor ?? null,
              allowBelowCost: plan?.allowBelowCost ?? false,
              bundle: { markupBps: known?.markupBps ?? null },
            },
            settings,
          );
          const fields = {
            tier: tierFor(option.validityDays),
            coverage: coverageFor(destination),
            destinationName: destination.kind === "country" ? null : destination.name,
            dataMb: option.dataMb,
            supplierMb: option.supplierMb,
            validityDays: option.validityDays,
            voiceMinutes: option.voiceMinutes,
            smsCount: option.smsCount,
            costMinor: option.costMinor,
            saleBlocked: priced.saleBlocked,
            withdrawnAt: null,
          };
          if (!plan) {
            newPlans.push({
              ...fields,
              slug: planSlug(code),
              providerId: provider.id,
              providerPackageCode: code,
              bundleId: bundle.id,
            });
            newPrices.set(code, priced.priceMinor);
            if (destination.kind === "country") newCountries.set(code, countryIds.get(destination.code)!);
            continue;
          }
          const before = Object.fromEntries(Object.keys(fields).map((key) => [key, plan[key as keyof typeof fields]]));
          const priceChanged = plan.prices[0]?.amountMinor !== priced.priceMinor;
          if (same(before, fields) && !priceChanged) continue;
          await tx.plan.update({ where: { id: plan.id }, data: fields });
          if (priceChanged) await savePrice(tx, plan.id, priced.priceMinor);
          result.plansUpdated++;
        }
      }

      if (newPlans.length) {
        await tx.plan.createMany({ data: newPlans });
        const created = await tx.plan.findMany({
          where: { providerId: provider.id, providerPackageCode: { in: newPlans.map((plan) => plan.providerPackageCode) } },
          select: { id: true, providerPackageCode: true },
        });
        await tx.planPrice.createMany({
          data: created.map((plan) => ({
            planId: plan.id,
            currency: SHOP_CURRENCY,
            amountMinor: newPrices.get(plan.providerPackageCode)!,
          })),
        });
        await tx.planCountry.createMany({
          data: created.flatMap((plan) => {
            const countryId = newCountries.get(plan.providerPackageCode);
            return countryId ? [{ planId: plan.id, countryId }] : [];
          }),
        });
        result.plansCreated = created.length;
      }

      if (complete) {
        const gone = knownPlans.filter((plan) => !plan.withdrawnAt && !seen.has(plan.providerPackageCode));
        await tx.plan.updateMany({ where: { id: { in: gone.map((plan) => plan.id) } }, data: { withdrawnAt: now, isFeatured: false } });
        const ids = bundles.map((bundle) => bundle.id);
        const { count } = await tx.bundle.updateMany({ where: { id: { notIn: ids }, isActive: true }, data: { isActive: false } });
        result.plansWithdrawn = gone.length;
        result.bundlesDeactivated = count;
      }
    },
    { timeout: 120_000, maxWait: 10_000 },
  );
  return result;
}

const savePrice = (tx: Prisma.TransactionClient, planId: string, amountMinor: number) =>
  tx.planPrice.upsert({
    where: { planId_currency: { planId, currency: SHOP_CURRENCY } },
    create: { planId, currency: SHOP_CURRENCY, amountMinor },
    update: { amountMinor },
  });

/** Country rows for single-country plans, so orders read "Germany · …". Returns ids by ISO code. */
async function ensureCountries(tx: Prisma.TransactionClient, bundles: SupplierBundle[]) {
  const codes = [...new Set(bundles.flatMap((bundle) => (bundle.countryCodes.length === 1 ? bundle.countryCodes : [])))];
  const known = await tx.country.findMany({ select: { isoCode: true, slug: true } });
  const have = new Set(known.map((country) => country.isoCode));
  const slugs = new Set(known.map((country) => country.slug));
  await tx.country.createMany({
    data: codes
      .filter((code) => !have.has(code))
      .map((code) => {
        const slug = countrySlug(code);
        return { isoCode: code, name: countryName(code), slug: slugs.has(slug) ? `${slug}-${code.toLowerCase()}` : slug };
      }),
  });
  const rows = await tx.country.findMany({ where: { isoCode: { in: codes } }, select: { id: true, isoCode: true } });
  return new Map(rows.map((row) => [row.isoCode, row.id]));
}

/** Recalculates every Keepgo price after a rule changed. */
export async function repriceAll(db: PrismaClient, rules?: PricingRules, where: Prisma.PlanWhereInput = {}) {
  const settings = rules ?? (await getSettings(db));
  const plans = await db.plan.findMany({
    where: { ...where, bundleId: { not: null } },
    select: {
      id: true,
      costMinor: true,
      priceOverrideMinor: true,
      allowBelowCost: true,
      saleBlocked: true,
      bundle: { select: { markupBps: true } },
      prices: { where: { currency: SHOP_CURRENCY }, select: { amountMinor: true } },
    },
  });
  const changed = plans.flatMap((plan) => {
    const next = pricePlan(plan, settings);
    return next.priceMinor === plan.prices[0]?.amountMinor && next.saleBlocked === plan.saleBlocked ? [] : [{ id: plan.id, ...next }];
  });
  await db.$transaction(
    async (tx) => {
      for (const plan of changed) {
        await tx.plan.update({ where: { id: plan.id }, data: { saleBlocked: plan.saleBlocked } });
        await savePrice(tx, plan.id, plan.priceMinor);
      }
    },
    { timeout: 120_000, maxWait: 10_000 },
  );
  return changed.length;
}
