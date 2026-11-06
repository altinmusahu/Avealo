/**
 * Plan catalogue for the public site (/esim/ and /esim/{slug}/). Static for
 * now; shaped so it can later come from the plans / countries tables.
 * Values in [BRACKETS] are placeholders from the design.
 */
import type { TileTone } from "./content";
import { ROUTES, esimPath } from "./routes";

export type RegionId =
  | "europe"
  | "balkans"
  | "asia-pacific"
  | "americas"
  | "middle-east"
  | "worldwide";
export type PlanKind = "country" | "super" | "global";

export const REGIONS: { id: RegionId; label: string }[] = [
  { id: "europe", label: "Europe" },
  { id: "balkans", label: "Balkans" },
  { id: "asia-pacific", label: "Asia Pacific" },
  { id: "americas", label: "Americas" },
  { id: "middle-east", label: "Middle East" },
];

const REGION_LABEL: Record<RegionId, string> = {
  europe: "Europe",
  balkans: "Balkans",
  "asia-pacific": "Asia Pacific",
  americas: "Americas",
  "middle-east": "Middle East",
  worldwide: "Worldwide",
};

export const regionLabel = (id: RegionId) => REGION_LABEL[id];

export type PlanOption = {
  id: string;
  dataGb: number | null;
  validityDays: number;
  price: string;
  mostPicked?: boolean;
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
  priceFrom: string;
  /** Super and global plans only. */
  countryCount?: string;
  intro?: string;
  pins?: CoveragePin[];
  faqs?: FaqItem[];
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
): CatalogueEntry => ({
  slug,
  name,
  code,
  region,
  kind,
  rank,
  priceFrom: "7.90",
  countryCount: "[N]",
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
  country("kosovo", "Kosovo", "XK", "balkans", 2, {
    heroCode: "PRN",
    pins: [
      { name: "Prizren", x: 36, y: 72 },
      { name: "Pristina", x: 58, y: 42 },
      { name: "Peja", x: 26, y: 38 },
    ],
  }),
  country("albania", "Albania", "AL", "balkans", 9, { heroCode: "TIA" }),
  country("north-macedonia", "North Macedonia", "MK", "balkans", 14, {
    heroCode: "SKP",
  }),
  country("serbia", "Serbia", "RS", "balkans", 12, { heroCode: "BEG" }),
  country("montenegro", "Montenegro", "ME", "balkans", 15, { heroCode: "TGD" }),
  country("germany", "Germany", "DE", "europe", 5, { heroCode: "FRA" }),
  country("italy", "Italy", "IT", "europe", 6, { heroCode: "FCO" }),
  country("france", "France", "FR", "europe", 7, { heroCode: "CDG" }),
  country("spain", "Spain", "ES", "europe", 8, { heroCode: "MAD" }),
  country("portugal", "Portugal", "PT", "europe", 10, { heroCode: "LIS" }),
  country("austria", "Austria", "AT", "europe", 13, { heroCode: "VIE" }),
  country("united-kingdom", "United Kingdom", "GB", "europe", 11, {
    heroCode: "LHR",
  }),
  country("turkey", "Türkiye", "TR", "middle-east", 4, {
    heroCode: "IST",
    priceFrom: "5.90",
  }),
  country(
    "united-arab-emirates",
    "United Arab Emirates",
    "AE",
    "middle-east",
    16,
    { heroCode: "DXB" },
  ),
  country("usa", "United States", "US", "americas", 3, {
    heroCode: "JFK",
    pins: [
      { name: "San Francisco", x: 10, y: 44 },
      { name: "Chicago", x: 62, y: 34 },
      { name: "New York", x: 84, y: 36 },
      { name: "Miami", x: 78, y: 80 },
    ],
  }),
  country("canada", "Canada", "CA", "americas", 18, { heroCode: "YYZ" }),
  country("mexico", "Mexico", "MX", "americas", 19, { heroCode: "MEX" }),
  country("japan", "Japan", "JP", "asia-pacific", 2.5, {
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
  country("south-korea", "South Korea", "KR", "asia-pacific", 17, {
    heroCode: "ICN",
  }),
  country("thailand", "Thailand", "TH", "asia-pacific", 20, {
    heroCode: "BKK",
  }),
  multi("europe-plus", "Europe Plus", "EU", "europe", "super", 0.5),
  multi("balkans", "Balkans", "BK", "balkans", "super", 21),
  multi("asia-pacific", "Asia Pacific", "AP", "asia-pacific", "super", 22),
  multi("americas", "Americas", "AM", "americas", "super", 23),
  multi("global", "Global", "GL", "worldwide", "global", 24),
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

export function findEntry(slug: string) {
  return CATALOGUE.find((entry) => entry.slug === slug) ?? null;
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
      price: (Number(entry.priceFrom) + extra).toFixed(2),
      mostPicked: dataGb === 10,
    }),
  );
}

/** The data sizes shown as chips on a list card. */
export function sizeChips(entry: CatalogueEntry) {
  return entry.kind === "country" ? [1, 3, 5, 10] : [3, 5, 10, 20];
}

export function kindLabel(entry: CatalogueEntry) {
  return entry.kind === "country"
    ? "Country"
    : entry.kind === "super"
      ? "Super plan"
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
