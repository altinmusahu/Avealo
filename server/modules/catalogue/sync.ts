import "server-only";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import type { KeepgoClient } from "@/server/modules/keepgo/client";
import type { KeepgoBundle, KeepgoRefill } from "@/server/modules/keepgo/schemas";
import { countryCode } from "./countries";
import { importBundles, type ImportResult, type SupplierBundle, type SupplierOption } from "./import";
import { costToMinor } from "./pricing";

/** A sync that would take this share of the bundles off sale is more likely a fault at the supplier. */
const MAX_LOSS = 0.5;

/** Reads Keepgo's current bundles and costs, and updates the catalogue from them. */
export async function syncCatalogue(db: PrismaClient, keepgo: KeepgoClient): Promise<ImportResult & { skipped: number }> {
  // The full list doesn't mark which bundles are ordered asynchronously; the ones missing from the plain list are.
  const all = await keepgo.listBundles(true);
  const sync = await keepgo.listBundles(false);
  const syncIds = new Set(sync.bundles.map((bundle) => bundle.id));
  if (sync.bundles.length === 0) throw new Error("Keepgo returned no bundles; the catalogue was left as it is");

  const active = await db.bundle.count({ where: { isActive: true, syncedAt: { not: null } } });
  if (all.bundles.length < active * MAX_LOSS) {
    throw new Error(`Keepgo returned ${all.bundles.length} bundles where ${active} were on sale; the catalogue was left as it is`);
  }
  const result = await importBundles(
    db,
    all.bundles.map((bundle) => fromKeepgo(bundle, !syncIds.has(bundle.id))),
    // A bundle we couldn't read isn't a bundle that's gone.
    { complete: all.skipped === 0 },
  );
  return { ...result, skipped: all.skipped };
}

export function fromKeepgo(bundle: KeepgoBundle, isAsync: boolean): SupplierBundle {
  const codes = bundle.coverage.map(countryCode);
  const unlimitedBundle = /unlimited/i.test(bundle.bundle_type);
  const isUnlimitedRefill = (refill: KeepgoRefill) => unlimitedBundle || /unlimited/i.test(refill.title ?? "");
  // An option without a price, or without an amount that isn't called unlimited, can't be sold honestly.
  const refills = bundle.refills.filter(
    (refill) => refill.price_usd > 0 && (isUnlimitedRefill(refill) || (refill.amount_mb ?? 0) > 0),
  );
  return {
    id: bundle.id,
    name: bundle.name,
    bundleType: bundle.bundle_type,
    isEsim: !/psim/i.test(bundle.product_type ?? "") && !/psim/i.test(bundle.bundle_type),
    isUnlimited: refills.some(isUnlimitedRefill),
    hasNumber: refills.some((refill) => refill.voice_minutes !== null || refill.sms_count !== null),
    countryCodes: [...new Set(codes.filter((code) => code !== null))],
    unknownCountries: bundle.coverage.filter((_, index) => codes[index] === null),
    networks: Object.fromEntries(
      bundle.networks.flatMap(({ title, local_networks }) => {
        const code = countryCode(title);
        return code && local_networks?.length ? [[code, local_networks]] : [];
      }),
    ),
    privacyIp: bundle.privacy_ip,
    live: { kycRequired: bundle.kyc_required, blockTier: bundle.block_tier, isAsync },
    options: refills.map((refill) => toOption(refill, isUnlimitedRefill(refill))),
  };
}

export function toOption(refill: KeepgoRefill, unlimited: boolean): SupplierOption {
  return {
    dataMb: unlimited ? null : refill.amount_mb,
    supplierMb: refill.amount_mb,
    validityDays: refill.amount_days && refill.amount_days > 0 ? refill.amount_days : null,
    voiceMinutes: refill.voice_minutes,
    smsCount: refill.sms_count,
    costMinor: costToMinor(refill.price_usd),
  };
}
