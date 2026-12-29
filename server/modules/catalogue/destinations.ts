import "server-only";
import type { PlanKind, RegionId, TaglineKey } from "@/lib/catalogue";
import { countryName, countryRegion, countrySlug } from "./countries";

/**
 * Pages for multi-country bundles. Bundles with exactly the same countries
 * share one page (`bundles` lists their Keepgo ids, the first one decides);
 * different country lists never do, so the coverage a page shows is true for
 * every plan on it. Names and taglines are translated in the language files:
 * catalogue.names.<slug> and catalogue.taglines.<key>.
 */
type MultiCountryPage = {
  bundles: number[];
  slug: string;
  name: string;
  region: RegionId;
  kind: Exclude<PlanKind, "country">;
  tagline: TaglineKey;
};

const PAGES: MultiCountryPage[] = [
  { bundles: [225], slug: "europe-plus", name: "Europe", region: "europe", kind: "super", tagline: "mostCountries" },
  { bundles: [433, 414], slug: "asia-pacific", name: "Asia", region: "asia-pacific", kind: "super", tagline: "backpacker" },
  { bundles: [226, 220], slug: "north-america", name: "North America", region: "americas", kind: "super", tagline: "usaCanadaMexico" },
  { bundles: [221], slug: "global", name: "Global", region: "worldwide", kind: "global", tagline: "worldwide" },
  { bundles: [232, 231], slug: "middle-east", name: "Middle East", region: "middle-east", kind: "super", tagline: "business" },
  { bundles: [187, 186], slug: "latin-america", name: "Latin America", region: "americas", kind: "super", tagline: "centralSouth" },
  { bundles: [21, 14], slug: "africa", name: "Africa", region: "africa", kind: "super", tagline: "safari" },
  { bundles: [234], slug: "global-lite", name: "Global Lite", region: "worldwide", kind: "global", tagline: "worldwide" },
  { bundles: [219], slug: "europe-no-expiry", name: "Europe No Expiry", region: "europe", kind: "super", tagline: "neverExpires" },
  { bundles: [434], slug: "europe-calls", name: "Europe Calls & Data", region: "europe", kind: "super", tagline: "withNumber" },
  { bundles: [13], slug: "europe-24", name: "Europe 24", region: "europe", kind: "super", tagline: "longStays" },
  { bundles: [12], slug: "asia-australia", name: "Asia & Australia", region: "asia-pacific", kind: "super", tagline: "longHaul" },
  { bundles: [188, 9, 6], slug: "usa-canada", name: "USA & Canada", region: "americas", kind: "super", tagline: "roadTrip" },
  { bundles: [19], slug: "asia-australia-no-expiry", name: "Asia & Australia No Expiry", region: "asia-pacific", kind: "super", tagline: "neverExpires" },
  { bundles: [3], slug: "asia-oceania-no-expiry", name: "Asia & Oceania No Expiry", region: "asia-pacific", kind: "super", tagline: "neverExpires" },
  { bundles: [2], slug: "asia-plus-no-expiry", name: "Asia Plus No Expiry", region: "asia-pacific", kind: "super", tagline: "neverExpires" },
  { bundles: [7], slug: "europe-uk-no-expiry", name: "Europe & UK No Expiry", region: "europe", kind: "super", tagline: "neverExpires" },
  { bundles: [5], slug: "europe-uae-no-expiry", name: "Europe & UAE No Expiry", region: "europe", kind: "super", tagline: "neverExpires" },
  { bundles: [1], slug: "europe-usa-no-expiry", name: "Europe & USA No Expiry", region: "europe", kind: "super", tagline: "neverExpires" },
  { bundles: [222], slug: "latin-america-caribbean-no-expiry", name: "Latin America & Caribbean No Expiry", region: "americas", kind: "super", tagline: "neverExpires" },
  { bundles: [294], slug: "latin-america-no-expiry", name: "Latin America No Expiry", region: "americas", kind: "super", tagline: "neverExpires" },
  { bundles: [411], slug: "russia-ukraine", name: "Russia & Ukraine", region: "europe", kind: "super", tagline: "twoCountries" },
  { bundles: [451], slug: "france-martinique", name: "France & Martinique", region: "europe", kind: "super", tagline: "withNumber" },
  { bundles: [17], slug: "south-pacific-no-expiry", name: "South Pacific No Expiry", region: "oceania", kind: "super", tagline: "neverExpires" },
];

export type Destination = {
  slug: string;
  name: string;
  region: RegionId;
  kind: PlanKind;
  code: string;
  tagline?: TaglineKey;
  /** Position among multi-country pages. */
  order: number;
};

/** Bundles with the same key share a destination page. */
export const coverageKey = (codes: readonly string[]) => [...codes].sort().join(",");

/** The page for a group of bundles that all cover `codes`. */
export function destinationFor(bundleIds: number[], codes: string[]): Destination {
  if (codes.length === 1) {
    const [code] = codes;
    return { slug: countrySlug(code), name: countryName(code), region: countryRegion(code), kind: "country", code, order: 0 };
  }
  const index = PAGES.findIndex((page) => page.bundles.some((id) => bundleIds.includes(id)));
  if (index >= 0) {
    const { slug, name, region, kind, tagline } = PAGES[index];
    return { slug, name, region, kind, tagline, code: slug === "europe-plus" ? "EU" : "", order: index };
  }
  // A bundle Keepgo added since: named after what it covers until it gets an entry above.
  const id = Math.min(...bundleIds);
  const names = codes.slice(0, 3).map(countryName);
  const regions = new Set(codes.map(countryRegion));
  return {
    slug: `multi-${id}`,
    name: codes.length <= 3 ? names.join(" & ") : `${names.slice(0, 2).join(", ")} + ${codes.length - 2} countries`,
    region: regions.size === 1 ? [...regions][0] : "worldwide",
    kind: "super",
    code: "",
    order: 1000 + id,
  };
}

/** The page a multi-country name belongs to: "Europe" → "europe-plus". */
export const slugOfMultiCountryName = (name: string) => PAGES.find((page) => page.name === name)?.slug;
