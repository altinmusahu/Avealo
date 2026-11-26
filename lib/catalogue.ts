/**
 * Shared public catalogue types and the sample catalogue used without a provider key.
 * Values in [BRACKETS] are placeholders from the design.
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
  validityDays: number;
  price: string;
  mostPicked?: boolean;
  details?: {
    name: string;
    kind: "data" | "number";
    network: string | null;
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
  providerSlug?: string;
  /** Super and global plans only. */
  countryCount?: string;
  /** Super and global plans only: the small label on the /esim/ card ("Road trip"). */
  tagline?: string;
  intro?: string;
  pins?: CoveragePin[];
  faqs?: FaqItem[];
  /**
   * Country plans: the one-row list of confirmed carriers in that country.
   * Super and global plans: every country the plan lists, with its status.
   * Leave it out until the supplier has sent the list.
   */
  coverage?: CoverageCountry[];
};

/** Not yet confirmed by the supplier: shown as "Awaiting confirmation", never as covered. */
const pending = (name: string, code: string): CoverageCountry => ({ name, code, status: "pending" });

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
  priceFrom: "4.90",
  ...extra,
});

const multi = (
  slug: string,
  name: string,
  code: string,
  region: RegionId,
  kind: "super" | "global",
  rank: number,
  priceFrom: string,
  countryCount: string,
  tagline: string,
): CatalogueEntry => ({
  slug,
  name,
  code,
  region,
  kind,
  rank,
  priceFrom,
  countryCount,
  tagline,
});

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
    priceFrom: "3.90",
    pins: [
      { name: "Prizren", x: 36, y: 72 },
      { name: "Pristina", x: 58, y: 42 },
      { name: "Peja", x: 26, y: 38 },
    ],
  }),
  country("albania", "Albania", "AL", "balkans", 10, { heroCode: "TIA", priceFrom: "3.90" }),
  country("north-macedonia", "North Macedonia", "MK", "balkans", 20, {
    heroCode: "SKP",
    priceFrom: "3.90",
  }),
  country("serbia", "Serbia", "RS", "balkans", 19, { heroCode: "BEG", priceFrom: "3.90" }),
  country("montenegro", "Montenegro", "ME", "balkans", 21, { heroCode: "TGD", priceFrom: "3.90" }),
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
    priceFrom: "5.90",
  }),
  country(
    "united-arab-emirates",
    "United Arab Emirates",
    "AE",
    "middle-east",
    12,
    { heroCode: "DXB", priceFrom: "6.90" },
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
  country("canada", "Canada", "CA", "americas", 24, { heroCode: "YYZ", priceFrom: "5.90" }),
  country("mexico", "Mexico", "MX", "americas", 25, { heroCode: "MEX", priceFrom: "5.90" }),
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
    faqs: [
      {
        question: "Does it work on the Shinkansen and subway?",
        answer:
          "Yes, wherever our partner network has coverage, including most major train lines and city subways. Coverage in tunnels and remote mountain areas can vary.",
      },
    ],
  }),
  country("south-korea", "South Korea", "KR", "asia-pacific", 26, {
    heroCode: "ICN",
    priceFrom: "5.90",
  }),
  country("thailand", "Thailand", "TH", "asia-pacific", 13, {
    heroCode: "BKK",
  }),
  country("greece", "Greece", "GR", "europe", 15, { heroCode: "ATH" }),
  country("croatia", "Croatia", "HR", "balkans", 17, { heroCode: "ZAG" }),
  country("netherlands", "Netherlands", "NL", "europe", 18, { heroCode: "AMS" }),
  country("egypt", "Egypt", "EG", "africa", 22, { heroCode: "CAI", priceFrom: "5.90" }),
  country("morocco", "Morocco", "MA", "africa", 23, { heroCode: "RAK", priceFrom: "5.90" }),
  country("singapore", "Singapore", "SG", "asia-pacific", 27, { heroCode: "SIN" }),
  country("indonesia", "Indonesia", "ID", "asia-pacific", 28, { heroCode: "DPS" }),
  country("vietnam", "Vietnam", "VN", "asia-pacific", 29, { heroCode: "SGN" }),
  country("india", "India", "IN", "asia-pacific", 30, { heroCode: "DEL", priceFrom: "5.90" }),
  country("malaysia", "Malaysia", "MY", "asia-pacific", 31, { heroCode: "KUL" }),
  country("saudi-arabia", "Saudi Arabia", "SA", "middle-east", 32, { heroCode: "RUH", priceFrom: "6.90" }),
  country("qatar", "Qatar", "QA", "middle-east", 33, { heroCode: "DOH", priceFrom: "6.90" }),
  country("jordan", "Jordan", "JO", "middle-east", 34, { heroCode: "AMM", priceFrom: "6.90" }),
  country("brazil", "Brazil", "BR", "americas", 35, { heroCode: "GRU", priceFrom: "6.90" }),
  country("argentina", "Argentina", "AR", "americas", 36, { heroCode: "EZE", priceFrom: "6.90" }),
  country("colombia", "Colombia", "CO", "americas", 37, { heroCode: "BOG", priceFrom: "6.90" }),
  country("peru", "Peru", "PE", "americas", 38, { heroCode: "LIM", priceFrom: "6.90" }),
  country("south-africa", "South Africa", "ZA", "africa", 39, { heroCode: "CPT", priceFrom: "6.90" }),
  country("kenya", "Kenya", "KE", "africa", 40, { heroCode: "NBO", priceFrom: "6.90" }),
  country("tanzania", "Tanzania", "TZ", "africa", 41, { heroCode: "DAR", priceFrom: "6.90" }),
  country("tunisia", "Tunisia", "TN", "africa", 42, { heroCode: "TUN", priceFrom: "5.90" }),
  country("australia", "Australia", "AU", "oceania", 43, { heroCode: "SYD", priceFrom: "5.90" }),
  country("new-zealand", "New Zealand", "NZ", "oceania", 44, { heroCode: "AKL", priceFrom: "5.90" }),
  multi("europe-plus", "Europe", "EU", "europe", "super", 0.5, "9.90", "39", "Most popular"),
  {
    ...multi("balkans", "Balkans", "BK", "balkans", "super", 50, "7.90", "8", "Road trip"),
    // The eight countries the Balkans plan is sold as covering. Switch each to
    // "covered" (with its networks) once the supplier confirms it.
    coverage: [
      pending("Albania", "AL"),
      pending("Bosnia and Herzegovina", "BA"),
      pending("Croatia", "HR"),
      pending("Kosovo", "XK"),
      pending("Montenegro", "ME"),
      pending("North Macedonia", "MK"),
      pending("Serbia", "RS"),
      pending("Slovenia", "SI"),
    ],
  },
  multi("asia-pacific", "Asia", "AP", "asia-pacific", "super", 51, "9.90", "14", "Backpacker"),
  multi("middle-east", "Middle East", "MDE", "middle-east", "super", 52, "11.90", "9", "Business"),
  multi("americas", "Americas", "AM", "americas", "super", 53, "12.90", "6", "North & South"),
  multi("africa", "Africa", "AF", "africa", "super", 54, "14.90", "12", "Safari"),
  multi("global", "Global", "GL", "worldwide", "global", 55, "19.90", "120+", "Worldwide"),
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
};

/** Featured super plans for the banner row on /esim/. */
export const SUPER_PLANS: {
  slug: string;
  label: string;
  theme: "sky" | "blue" | "indigo" | "navy";
}[] = [
  { slug: "europe-plus", label: "Most picked", theme: "sky" },
  { slug: "balkans", label: "Regional", theme: "blue" },
  { slug: "asia-pacific", label: "Regional", theme: "indigo" },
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

/**
 * The plan page for a `?plan=` value from "Buy now" / "Choose" links: a plan
 * option id ("japan-5gb") or a bare slug. Unknown values fall back to /esim/.
 */
export function planPathFor(plan: unknown) {
  if (typeof plan !== "string") return ROUTES.destinations;
  const entry = findEntry(plan.replace(/-(?:\d+gb|unlimited)$/, ""));
  if (!entry) return ROUTES.destinations;
  return planOptions(entry).some((option) => option.id === plan)
    ? `${esimPath(entry.slug)}?plan=${encodeURIComponent(plan)}`
    : esimPath(entry.slug);
}

/** Sample catalogue prices from the approved design; replace with provider pricing before launch. */
export function planOptions(entry: CatalogueEntry): PlanOption[] {
  if (entry.priceFrom === null) return [];
  const priceFrom = Number(entry.priceFrom);
  const countrySizes: [number | null, number, number][] = [
    [1, 7, 0],
    [3, 15, 3],
    [10, 30, 8],
    [20, 30, 15],
    [null, 7, 25],
  ];
  const regionalSizes: [number | null, number, number][] = [
    [3, 15, 0],
    [5, 30, 3],
    [10, 30, 8],
    [20, 30, 15],
  ];
  return (entry.kind === "country" ? countrySizes : regionalSizes).map(
    ([dataGb, validityDays, extra]) => ({
      id: `${entry.slug}-${dataGb === null ? "unlimited" : `${dataGb}gb`}`,
      dataGb,
      validityDays,
      price: (priceFrom + extra).toFixed(2),
      mostPicked: dataGb === 10,
    }),
  );
}

/** One row under "Plan details". `null` means the supplier hasn't confirmed it yet. */
export type PlanFact = { label: string; value: string | null };

/**
 * The answers a traveller needs before buying, for the selected option.
 * Provider plans use the supplier's fields; sample plans use what the site
 * already promises (starts on first connection, hotspot, top-ups). Anything
 * the supplier hasn't confirmed stays `null` rather than being guessed.
 */
export function planFacts(entry: CatalogueEntry, option: PlanOption): PlanFact[] {
  const details = option.details;
  const place = entry.kind === "country" ? entry.name : "a covered country";
  const yesNo = (value: boolean | null | undefined, sample: string) =>
    details ? (value == null ? null : value ? "Allowed" : "Not allowed") : sample;
  const facts: PlanFact[] = [
    { label: "When it starts", value: details?.kind === "number" ? "When you install the eSIM" : `When it first connects to a network in ${place}, not when you buy or install it` },
    { label: "Validity", value: `${option.validityDays} ${option.validityDays === 1 ? "day" : "days"} from activation` },
    { label: "Calls & texts", value: details?.kind === "number" ? "Includes a phone number" : "Data only. Your home SIM keeps your number" },
    { label: "Hotspot sharing", value: yesNo(details?.hotspot, "Allowed") },
    { label: "Top-ups", value: details ? null : "Add data to the same eSIM" },
  ];
  if (details) facts.push({ label: "Network", value: details.network });
  if (option.dataGb === null) {
    if (details?.fairUse) {
      facts.push({ label: "Fair use", value: details.fairUse });
    } else {
      facts.push(
        { label: "Full-speed data per day", value: null },
        { label: "Speed after that", value: null },
        { label: "Hotspot limit", value: null },
      );
    }
  }
  return facts;
}

/** The data sizes shown as chips on a list card. */
export function sizeChips(entry: CatalogueEntry) {
  return entry.kind === "country" ? [1, 3, 5, 10] : [3, 5, 10, 20];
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

export function faqsFor(entry: CatalogueEntry): FaqItem[] {
  const where = entry.kind === "country" ? entry.name : "every covered country";
  return [
    ...(entry.faqs ?? [
      {
        question: `Does it work everywhere in ${entry.kind === "country" ? entry.name : "the region"}?`,
        answer:
          "It works wherever our partner networks have coverage, which includes all major cities and most travel routes. Coverage in remote areas can vary.",
      },
    ]),
    {
      question: "Can I use WhatsApp, maps and ride apps?",
      answer:
        "Yes. Your plan is regular mobile data, so every app that works online works with Avealo.",
    },
    {
      question: `Do I get a local phone number?`,
      answer: `No, plans are data only. Your home SIM stays on for calls and texts, and you can call over WhatsApp or FaceTime using your data in ${where}.`,
    },
    {
      question: "When does my 30 days start?",
      answer: `When your eSIM first connects to a network in ${where}, not when you buy or install it. So you can install days before your trip.`,
    },
  ];
}

/** Up to three other plans for "Travelling further?", same region first. */
export function relatedEntries(entry: CatalogueEntry) {
  const others = CATALOGUE.filter((other) => other.slug !== entry.slug);
  const sameRegion = others.filter((other) => other.region === entry.region);
  const rest = others
    .filter((other) => other.region !== entry.region)
    .sort((a, b) => a.rank - b.rank);
  return [...sameRegion, ...rest].slice(0, 3);
}
