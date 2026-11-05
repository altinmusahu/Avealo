/**
 * Landing page copy and data. Values in [BRACKETS] are placeholders carried
 * over from the design — replace them with real plan data before launch.
 */

/** Colour of a destination code tile. */
export type TileTone = "blue" | "sky" | "navy" | "slate";

export const navLinks = [
  { href: "/plans", label: "Plans" },
  { href: "/devices", label: "Devices" },
  { href: "/help", label: "Help" },
  { href: "/contact", label: "Contact" },
];

export const heroChips: { code: string; name: string; slug: string; tone: TileTone }[] = [
  { code: "ZRH", slug: "switzerland", name: "Switzerland", tone: "blue" },
  { code: "HND", slug: "japan", name: "Japan", tone: "navy" },
  { code: "JFK", slug: "united-states", name: "United States", tone: "sky" },
  { code: "IST", slug: "turkiye", name: "Türkiye", tone: "blue" },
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
  { slug: "switzerland", code: "ZRH", name: "Switzerland", kind: "Country plan", price: "[PRICE]", tone: "blue" },
  { slug: "japan", code: "HND", name: "Japan", kind: "Country plan", price: "[PRICE]", tone: "navy" },
  { slug: "united-states", code: "JFK", name: "United States", kind: "Country plan", price: "[PRICE]", tone: "blue" },
  { slug: "turkiye", code: "IST", name: "Türkiye", kind: "Country plan", price: "[PRICE]", tone: "slate" },
  { slug: "kosovo", code: "PRN", name: "Kosovo", kind: "Country plan", price: "[PRICE]", tone: "sky" },
  { slug: "portugal", code: "LIS", name: "Portugal", kind: "Country plan", price: "[PRICE]", tone: "navy" },
  { slug: "europe-plus", code: "EU", name: "Europe", kind: "Regional · [N] countries", price: "[PRICE]", tone: "blue" },
  { slug: "global", code: "GL", name: "Global", kind: "Worldwide · [N] countries", price: "[PRICE]", tone: "slate" },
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
    data: "[X] GB",
    description: "For a city break. Valid [N] days.",
    price: "[PRICE]",
  },
  {
    id: "explorer",
    name: "Explorer",
    tag: "Most picked",
    data: "[X] GB",
    description: "For a proper trip. Valid [N] days.",
    price: "[PRICE]",
    featured: true,
  },
  {
    id: "nomad",
    name: "Nomad",
    data: "[X] GB",
    description: "For long hauls across a region. Valid [N] days.",
    price: "[PRICE]",
  },
];

export const footerColumns = [
  {
    title: "Product",
    links: [
      { href: "/plans", label: "All plans" },
      { href: "/plans#destinations", label: "Destinations" },
      { href: "/devices", label: "Compatible devices" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: "/help", label: "Help centre" },
      { href: "/contact", label: "Contact" },
      { href: "/account", label: "My account" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms & conditions" },
    ],
  },
];
