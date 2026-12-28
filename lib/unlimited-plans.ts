import { findEntry, usdMinor, type CatalogueEntry, type PlanOption } from "./catalogue";

/** Destinations for the homepage's unlimited section, best sellers first. Only those selling unlimited data are shown. */
const FEATURED = [
  "italy",
  "france",
  "switzerland",
  "spain",
  "germany",
  "greece",
  "united-kingdom",
  "usa",
  "japan",
];

export type UnlimitedOffer = {
  planId: string;
  slug: string;
  name: string;
  code: string;
  kind: CatalogueEntry["kind"];
  priceMinor: number;
  includesCalls: boolean;
};

/** The offers for one trip length, one per destination. */
export type UnlimitedGroup = { days: number; offers: UnlimitedOffer[] };

/** The cheapest unlimited plan per destination and trip length, shortest trip first. */
export function groupUnlimited(items: { entry: CatalogueEntry; plans: PlanOption[] }[]): UnlimitedGroup[] {
  const groups = new Map<number, UnlimitedOffer[]>();
  for (const { entry, plans } of items) {
    const cheapest = new Map<number, PlanOption>();
    for (const plan of plans) {
      if (plan.dataGb !== null || plan.validityDays === null) continue;
      const current = cheapest.get(plan.validityDays);
      if (!current || usdMinor(plan.price) < usdMinor(current.price)) cheapest.set(plan.validityDays, plan);
    }
    for (const [days, plan] of cheapest) {
      const offer: UnlimitedOffer = {
        planId: plan.id,
        slug: entry.slug,
        name: entry.name,
        code: entry.code,
        kind: entry.kind,
        priceMinor: usdMinor(plan.price),
        includesCalls: plan.details?.kind === "number",
      };
      groups.set(days, [...(groups.get(days) ?? []), offer]);
    }
  }
  return [...groups].map(([days, offers]) => ({ days, offers })).sort((a, b) => a.days - b.days);
}

export async function unlimitedPlans(
  entries: CatalogueEntry[],
  plansOf: (entry: CatalogueEntry) => Promise<PlanOption[] | null>,
): Promise<UnlimitedGroup[]> {
  const found = FEATURED.flatMap((slug) => findEntry(slug, entries) ?? []);
  return groupUnlimited(await Promise.all(found.map(async (entry) => ({ entry, plans: (await plansOf(entry)) ?? [] }))));
}

/** The lowest price in the section, for "from …"; null when nothing unlimited is on sale. */
export function lowestUnlimitedPrice(groups: UnlimitedGroup[]): number | null {
  const prices = groups.flatMap(({ offers }) => offers.map((offer) => offer.priceMinor));
  return prices.length ? Math.min(...prices) : null;
}
