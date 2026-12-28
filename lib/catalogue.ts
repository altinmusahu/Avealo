/**
 * Shared public catalogue types, and the hand-written details (order, map pins,
 * airport codes, intros) for well-known destinations. What's actually on sale,
 * its prices and coverage come from the database: server/modules/catalogue.
 */
import type { TileTone } from "./content";
import { ROUTES, esimPath } from "./routes";

export type RegionId =
  | "europe"
  | "balkans"
  | "asia-pacific"
  | "americas"
  | "africa"
  | "middle-east"
  | "oceania"
  | "worldwide";
export type PlanKind = "country" | "super" | "global";

/** Region filter chips on /esim/. Balkans countries count as Europe there. */
export const REGIONS: { id: RegionId; label: string }[] = [
  { id: "europe", label: "Europe" },
  { id: "asia-pacific", label: "Asia" },
  { id: "americas", label: "Americas" },
  { id: "africa", label: "Africa" },
  { id: "middle-east", label: "Middle East" },
  { id: "oceania", label: "Oceania" },
];

const REGION_LABEL: Record<RegionId, string> = {
  europe: "Europe",
  balkans: "the Balkans",
  "asia-pacific": "Asia",
  americas: "the Americas",
  africa: "Africa",
  "middle-east": "the Middle East",
  oceania: "Oceania",
  worldwide: "Worldwide",
};

export const regionLabel = (id: RegionId) => REGION_LABEL[id];

export type PlanOption = {
  id: string;
  dataGb: number | null;
  /** null = never expires. */
  validityDays: number | null;
  /** In US dollars, e.g. "4.20". */
  price: string;
  details?: {
    name: string;
    kind: "data" | "number";
    /**
     * The networks this very plan connects to, by country code; "*" when the
     * supplier lists them without saying which country. Other plans for the same
     * destination can use different ones.
     */
    networks: Record<string, string[]>;
    hotspot: boolean | null;
    fairUse: string | null;
    terms: string[];
  };
};

/**
 * Whether the supplier has confirmed a country on a plan. Only "covered" may be
 * shown as working; "pending" means we list it but are still confirming it.
 */
export type CoverageStatus = "covered" | "excluded" | "pending";

export type CoverageCountry = {
  name: string;
  /** ISO 3166-1 alpha-2, or "XK" for Kosovo. */
  code: string;
  status: CoverageStatus;
  /** Confirmed carriers, e.g. ["Vala", "IPKO"]. Empty until the supplier confirms them. */
  networks?: string[];
  /** "4G", "5G" or "4G/5G", once confirmed. */
  technology?: string;
};

/** A city pin on the coverage map; x / y are percentages of the map box. */
export type CoveragePin = { name: string; x: number; y: number };

export type FaqItem = { question: string; answer: string };

export type CatalogueEntry = {
  slug: string;
  name: string;
  /** Two-letter code on list tiles ("CH", "EU"). */
  code: string;
  /** Airport-style code on the detail hero ("HND"); falls back to `code`. */
  heroCode?: string;
  region: RegionId;
  kind: PlanKind;
  /** Lower = more popular; drives the default sort. */
  rank: number;
  priceFrom: string | null;
  /** Super and global plans only. */
  countryCount?: string;
  /** Super and global plans only: the small label on the /esim/ card ("Road trip"). */
  tagline?: string;
  intro?: string;
  pins?: CoveragePin[];
  /**
   * Country plans: the one-row list of confirmed carriers in that country.
   * Super and global plans: every country the plan lists, with its status.
   * Leave it out until the supplier has sent the list.
   */
  coverage?: CoverageCountry[];
};

const country = (
  slug: string,
  name: string,
  code: string,
  region: RegionId,
  rank: number,
  extra: Partial<CatalogueEntry> = {},
): CatalogueEntry => ({
  slug,
  name,
  code,
  region,
  kind: "country",
  rank,
  priceFrom: null,
  ...extra,
});

/** Known countries. `priceFrom` is null here: only the database knows prices. */
export const CATALOGUE: CatalogueEntry[] = [
  country("switzerland", "Switzerland", "CH", "europe", 1, {
    heroCode: "ZRH",
    intro:
      "From Zürich’s trams to the Alps, stay online. Install at home, switch on when you land in Zürich or Geneva.",
    pins: [
      { name: "Basel", x: 34, y: 28 },
      { name: "Zürich", x: 55, y: 34 },
      { name: "Bern", x: 38, y: 55 },
      { name: "Geneva", x: 16, y: 74 },
    ],
  }),
  country("kosovo", "Kosovo", "XK", "balkans", 9, {
    heroCode: "PRN",
    pins: [
      { name: "Prizren", x: 36, y: 72 },
      { name: "Pristina", x: 58, y: 42 },
      { name: "Peja", x: 26, y: 38 },
    ],
  }),
  country("albania", "Albania", "AL", "balkans", 10, { heroCode: "TIA" }),
  country("north-macedonia", "North Macedonia", "MK", "balkans", 20, {
    heroCode: "SKP",
  }),
  country("serbia", "Serbia", "RS", "balkans", 19, { heroCode: "BEG" }),
  country("montenegro", "Montenegro", "ME", "balkans", 21, { heroCode: "TGD" }),
  country("germany", "Germany", "DE", "europe", 5, { heroCode: "FRA" }),
  country("italy", "Italy", "IT", "europe", 2, { heroCode: "FCO" }),
  country("france", "France", "FR", "europe", 4, { heroCode: "CDG" }),
  country("spain", "Spain", "ES", "europe", 6, { heroCode: "MAD" }),
  country("portugal", "Portugal", "PT", "europe", 14, { heroCode: "LIS" }),
  country("austria", "Austria", "AT", "europe", 16, { heroCode: "VIE" }),
  country("united-kingdom", "United Kingdom", "GB", "europe", 11, {
    heroCode: "LHR",
  }),
  country("turkey", "Türkiye", "TR", "middle-east", 3, {
    heroCode: "IST",
  }),
  country(
    "united-arab-emirates",
    "United Arab Emirates",
    "AE",
    "middle-east",
    12,
    { heroCode: "DXB" },
  ),
  country("usa", "United States", "US", "americas", 7, {
    heroCode: "JFK",
    pins: [
      { name: "San Francisco", x: 10, y: 44 },
      { name: "Chicago", x: 62, y: 34 },
      { name: "New York", x: 84, y: 36 },
      { name: "Miami", x: 78, y: 80 },
    ],
  }),
  country("canada", "Canada", "CA", "americas", 24, { heroCode: "YYZ" }),
  country("mexico", "Mexico", "MX", "americas", 25, { heroCode: "MEX" }),
  country("japan", "Japan", "JP", "asia-pacific", 8, {
    heroCode: "HND",
    intro:
      "From Tokyo’s subway to Kyoto’s temples, land online. Install at home, switch on when you touch down at Haneda or Narita.",
    pins: [
      { name: "Sapporo", x: 72, y: 24 },
      { name: "Tokyo", x: 63, y: 46 },
      { name: "Kyoto · Osaka", x: 46, y: 60 },
      { name: "Fukuoka", x: 28, y: 76 },
    ],
  }),
  country("south-korea", "South Korea", "KR", "asia-pacific", 26, {
    heroCode: "ICN",
  }),
  country("thailand", "Thailand", "TH", "asia-pacific", 13, {
    heroCode: "BKK",
  }),
  country("greece", "Greece", "GR", "europe", 15, { heroCode: "ATH" }),
  country("croatia", "Croatia", "HR", "balkans", 17, { heroCode: "ZAG" }),
  country("netherlands", "Netherlands", "NL", "europe", 18, { heroCode: "AMS" }),
  country("egypt", "Egypt", "EG", "africa", 22, { heroCode: "CAI" }),
  country("morocco", "Morocco", "MA", "africa", 23, { heroCode: "RAK" }),
  country("singapore", "Singapore", "SG", "asia-pacific", 27, { heroCode: "SIN" }),
  country("indonesia", "Indonesia", "ID", "asia-pacific", 28, { heroCode: "DPS" }),
  country("vietnam", "Vietnam", "VN", "asia-pacific", 29, { heroCode: "SGN" }),
  country("india", "India", "IN", "asia-pacific", 30, { heroCode: "DEL" }),
  country("malaysia", "Malaysia", "MY", "asia-pacific", 31, { heroCode: "KUL" }),
  country("saudi-arabia", "Saudi Arabia", "SA", "middle-east", 32, { heroCode: "RUH" }),
  country("qatar", "Qatar", "QA", "middle-east", 33, { heroCode: "DOH" }),
  country("jordan", "Jordan", "JO", "middle-east", 34, { heroCode: "AMM" }),
  country("brazil", "Brazil", "BR", "americas", 35, { heroCode: "GRU" }),
  country("argentina", "Argentina", "AR", "americas", 36, { heroCode: "EZE" }),
  country("colombia", "Colombia", "CO", "americas", 37, { heroCode: "BOG" }),
  country("peru", "Peru", "PE", "americas", 38, { heroCode: "LIM" }),
  country("south-africa", "South Africa", "ZA", "africa", 39, { heroCode: "CPT" }),
  country("kenya", "Kenya", "KE", "africa", 40, { heroCode: "NBO" }),
  country("tanzania", "Tanzania", "TZ", "africa", 41, { heroCode: "DAR" }),
  country("tunisia", "Tunisia", "TN", "africa", 42, { heroCode: "TUN" }),
  country("australia", "Australia", "AU", "oceania", 43, { heroCode: "SYD" }),
  country("new-zealand", "New Zealand", "NZ", "oceania", 44, { heroCode: "AKL" }),
];

// Every destination shares /esim/{slug}/, so a duplicate slug would make two pages collide.
if (new Set(CATALOGUE.map((entry) => entry.slug)).size !== CATALOGUE.length) {
  throw new Error("lib/catalogue.ts: destination slugs must be unique");
}

/**
 * Old slugs that changed, mapped to the current ones. next.config.ts
 * 301-redirects /esim/{old}/ (and the legacy /plans/{old}) to the new page.
 */
export const RENAMED_SLUGS: Record<string, string> = {
  "united-states": "usa",
  turkiye: "turkey",
  balkans: "europe-plus",
  americas: "north-america",
};

/** Featured super plans for the banner row on /esim/. */
export const SUPER_PLANS: {
  slug: string;
  label: string;
  theme: "sky" | "blue" | "indigo" | "navy";
}[] = [
  { slug: "europe-plus", label: "Most picked", theme: "sky" },
  { slug: "asia-pacific", label: "Regional", theme: "indigo" },
  { slug: "north-america", label: "Regional", theme: "blue" },
  { slug: "global", label: "Worldwide", theme: "navy" },
];

const TONES: TileTone[] = ["sky", "navy", "blue", "slate"];

/** Tiles cycle through the brand tones in catalogue order, as in the design. */
export function toneFor(entry: CatalogueEntry): TileTone {
  return TONES[CATALOGUE.indexOf(entry) % TONES.length];
}

export function findEntry(slug: string, entries = CATALOGUE) {
  return entries.find((entry) => entry.slug === slug) ?? null;
}

/** The page for a `?plan=` destination slug from sign-up links; anything else goes to the directory. */
export function planPathFor(plan: unknown) {
  return typeof plan === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(plan) ? esimPath(plan) : ROUTES.destinations;
}

/** "4.20" → 420 */
export const usdMinor = (price: string) => Math.round(Number(price) * 100);

/** "5 GB", "500 MB", "Unlimited" */
export const planSizeLabel = (dataGb: number | null) =>
  dataGb === null ? "Unlimited" : dataGb < 1 ? `${Math.round(dataGb * 1024)} MB` : `${dataGb} GB`;

/** "30 days", "1 day", "No expiry" */
export const daysLabel = (days: number | null) => (days === null ? "No expiry" : `${days} ${days === 1 ? "day" : "days"}`);

/** Every network a plan can use, in all its countries. */
export const planNetworks = (option: PlanOption | undefined) =>
  [...new Set(Object.values(option?.details?.networks ?? {}).flat())].sort((a, b) => a.localeCompare(b));

/** One row under "Plan details". `null` means the supplier hasn't confirmed it yet. */
export type PlanFact = { label: string; value: string | null };

/**
 * The answers a traveller needs before buying, for the selected option.
 * Anything the supplier hasn't confirmed stays `null` rather than being guessed.
 */
export function planFacts(entry: CatalogueEntry, option: PlanOption): PlanFact[] {
  const details = option.details;
  const place = entry.kind === "country" ? entry.name : "a covered country";
  const hotspot = details?.hotspot;
  const facts: PlanFact[] = [
    { label: "When it starts", value: `When it first connects to a network in ${place}, not when you buy or install it` },
    { label: "Validity", value: option.validityDays === null ? "Your data doesn’t expire" : `${daysLabel(option.validityDays)} from activation` },
    { label: "Calls & texts", value: details?.kind === "number" ? "Includes a phone number, calls and SMS" : "Data only. Your home SIM keeps your number" },
    { label: "Hotspot sharing", value: hotspot == null ? null : hotspot ? "Allowed" : "Not allowed" },
    { label: "Top-ups", value: "Add data to the same eSIM in My eSIMs, where the plan offers it" },
  ];
  if (option.dataGb === null) {
    facts.push({ label: "Fair use", value: details?.fairUse ?? null });
  }
  return facts;
}

export function kindLabel(entry: CatalogueEntry) {
  return entry.kind === "country"
    ? "Country"
    : entry.kind === "super"
      ? "Regional plan"
      : "Global";
}

export function introFor(entry: CatalogueEntry) {
  if (entry.intro) return entry.intro;
  if (entry.kind === "country") {
    return `Land online anywhere in ${entry.name}. Install at home, switch on when you touch down, and keep your number for calls and texts.`;
  }
  return `One eSIM for ${entry.countryCount} countries${entry.kind === "global" ? " worldwide" : ` across ${regionLabel(entry.region)}`}. Cross borders without swapping plans.`;
}
