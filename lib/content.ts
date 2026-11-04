/**
 * Landing page copy and data. Values in [BRACKETS] are placeholders carried
 * over from the design — replace them with real plan data before launch.
 */

/** Colour of a destination code tile. */
export type TileTone = "blue" | "sky" | "navy" | "slate";

export const navLinks = [
  { href: "#destinations", label: "Destinations" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#app", label: "App" },
  { href: "#plans", label: "Plans" },
];

export const heroChips: { code: string; name: string; tone: TileTone }[] = [
  { code: "ZRH", name: "Switzerland", tone: "blue" },
  { code: "HND", name: "Japan", tone: "navy" },
  { code: "JFK", name: "United States", tone: "sky" },
  { code: "IST", name: "Türkiye", tone: "blue" },
  { code: "EU", name: "Europe", tone: "slate" },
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
  code: string;
  name: string;
  kind: string;
  price: string;
  tone: TileTone;
};

export const destinations: Destination[] = [
  { code: "ZRH", name: "Switzerland", kind: "Country plan", price: "[PRICE]", tone: "blue" },
  { code: "HND", name: "Japan", kind: "Country plan", price: "[PRICE]", tone: "navy" },
  { code: "JFK", name: "United States", kind: "Country plan", price: "[PRICE]", tone: "blue" },
  { code: "IST", name: "Türkiye", kind: "Country plan", price: "[PRICE]", tone: "slate" },
  { code: "PRN", name: "Kosovo", kind: "Country plan", price: "[PRICE]", tone: "sky" },
  { code: "LIS", name: "Portugal", kind: "Country plan", price: "[PRICE]", tone: "navy" },
  { code: "EU", name: "Europe", kind: "Regional · [N] countries", price: "[PRICE]", tone: "blue" },
  { code: "GL", name: "Global", kind: "Worldwide · [N] countries", price: "[PRICE]", tone: "slate" },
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

export const footerLinks = [
  { href: "#destinations", label: "Destinations" },
  { href: "#plans", label: "Plans" },
  { href: "#support", label: "Support" },
  { href: "#privacy", label: "Privacy" },
];
