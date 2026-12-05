/**
 * Landing page copy and data. Values in [BRACKETS] are placeholders carried
 * over from the design — replace them with real plan data before launch.
 */
import type { Messages } from "./i18n/types";
import { ROUTES, esimPath } from "./routes";

/** Colour of a destination code tile. */
export type TileTone = "blue" | "sky" | "navy" | "slate";

/** Main navigation. Labels are translated: messages/<locale>.json → nav.links.<key>. */
export const navLinks: { href: string; key: keyof Messages["nav"]["links"]; menu?: boolean }[] = [
  { href: ROUTES.destinations, key: "plans", menu: true },
  { href: `${ROUTES.destinations}#all-destinations`, key: "destinations" },
  { href: ROUTES.devices, key: "devices" },
  { href: ROUTES.guide, key: "guide" },
  { href: ROUTES.faq, key: "faq" },
  { href: ROUTES.contact, key: "contact" },
];

export const heroChips: {
  code: string;
  name: string;
  slug: string;
  tone: TileTone;
}[] = [
  { code: "ZRH", slug: "switzerland", name: "Switzerland", tone: "blue" },
  { code: "HND", slug: "japan", name: "Japan", tone: "navy" },
  { code: "JFK", slug: "usa", name: "United States", tone: "sky" },
  { code: "IST", slug: "turkey", name: "Türkiye", tone: "blue" },
  { code: "EU", slug: "europe-plus", name: "Europe", tone: "slate" },
];

export type Step = {
  title: string;
  body: string;
  icon: "globe" | "qr" | "landing";
};

export const steps: Step[] = [
  {
    title: "Pick a destination",
    body: "Choose the country or region you’re flying to and how much data you need.",
    icon: "globe",
  },
  {
    title: "Scan the QR",
    body: "Your eSIM arrives instantly by email and in the app. Scan once at home, on Wi‑Fi.",
    icon: "qr",
  },
  {
    title: "Land connected",
    body: "Switch data to your Avealo line when you arrive. Maps, rides and messages just work.",
    icon: "landing",
  },
];

export type Feature = {
  title: string;
  body: string;
  icon: "phone" | "plus" | "bell";
};

export const appFeatures: Feature[] = [
  {
    title: "Keep your number",
    body: "Your home SIM stays active for calls and texts while Avealo handles data.",
    icon: "phone",
  },
  {
    title: "Top up in one tap",
    body: "Running low? Add more data to the same eSIM, no reinstall.",
    icon: "plus",
  },
  {
    title: "Smart reminders",
    body: "Low-data warnings and expiry reminders, so you’re never cut off mid-trip.",
    icon: "bell",
  },
];

export type Destination = {
  slug: string;
  code: string;
  name: string;
  kind: string;
  price: string;
  tone: TileTone;
};

export const destinations: Destination[] = [
  {
    slug: "switzerland",
    code: "ZRH",
    name: "Switzerland",
    kind: "Country plan",
    price: "12.99",
    tone: "blue",
  },
  {
    slug: "japan",
    code: "HND",
    name: "Japan",
    kind: "Country plan",
    price: "12.99",
    tone: "navy",
  },
  {
    slug: "usa",
    code: "JFK",
    name: "United States",
    kind: "Country plan",
    price: "12.99",
    tone: "blue",
  },
  {
    slug: "turkey",
    code: "IST",
    name: "Türkiye",
    kind: "Country plan",
    price: "12.99",
    tone: "slate",
  },
  {
    slug: "kosovo",
    code: "PRN",
    name: "Kosovo",
    kind: "Country plan",
    price: "12.99",
    tone: "sky",
  },
  {
    slug: "portugal",
    code: "LIS",
    name: "Portugal",
    kind: "Country plan",
    price: "12.99",
    tone: "navy",
  },
  {
    slug: "europe-plus",
    code: "EU",
    name: "Europe",
    kind: "Regional · [N] countries",
    price: "12.99",
    tone: "blue",
  },
  {
    slug: "global",
    code: "GL",
    name: "Global",
    kind: "Worldwide · [N] countries",
    price: "12.99",
    tone: "slate",
  },
];

export type Plan = {
  id: string;
  name: string;
  tag?: string;
  data: string;
  description: string;
  price: string;
  featured?: boolean;
};

export const plans: Plan[] = [
  {
    id: "weekend",
    name: "Weekend",
    data: "5 GB",
    description: "For a city break. Valid [N] days.",
    price: "12.99",
  },
  {
    id: "explorer",
    name: "Explorer",
    tag: "Most picked",
    data: "5 GB",
    description: "For a proper trip. Valid [N] days.",
    price: "12.99",
    featured: true,
  },
  {
    id: "nomad",
    name: "Nomad",
    data: "5 GB",
    description: "For long hauls across a region. Valid [N] days.",
    price: "12.99",
  },
];

/** Footer link columns. Titles and labels are translated: messages/<locale>.json → footer.columns.<column>. */
export const footerColumns = [
  {
    key: "explore",
    links: [
      { href: ROUTES.countries, key: "countries" },
      { href: ROUTES.regions, key: "regions" },
      { href: esimPath("global"), key: "global" },
      { href: ROUTES.destinations, key: "all" },
    ],
  },
  {
    key: "support",
    links: [
      { href: ROUTES.guide, key: "guide" },
      { href: ROUTES.faq, key: "faq" },
      { href: `${ROUTES.home}#how-it-works`, key: "howItWorks" },
      { href: ROUTES.devices, key: "devices" },
      { href: ROUTES.contact, key: "contact" },
    ],
  },
  {
    key: "legal",
    links: [
      { href: ROUTES.terms, key: "terms" },
      { href: ROUTES.privacy, key: "privacy" },
      { href: `${ROUTES.privacy}#cookies`, key: "cookies" },
    ],
  },
] as const;
