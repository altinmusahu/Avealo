/**
 * Site content. Values in [BRACKETS] are placeholders carried over from the
 * design — replace them with real plan data before launch.
 */

export type PassTheme = "red" | "ink" | "blush" | "sun" | "sea";

export type Destination = {
  code: string;
  city: string;
  data: string;
  validity: string;
  theme: PassTheme;
};

export const destinations: Destination[] = [
  { code: "ZRH", city: "Zürich", data: "[X] GB", validity: "[N] days", theme: "red" },
  { code: "HND", city: "Tokyo", data: "[X] GB", validity: "[N] days", theme: "ink" },
  { code: "PRN", city: "Pristina", data: "[X] GB", validity: "[N] days", theme: "blush" },
  { code: "JFK", city: "New York", data: "[X] GB", validity: "[N] days", theme: "sun" },
  { code: "LIS", city: "Lisbon", data: "[X] GB", validity: "[N] days", theme: "sea" },
];

export type Step = {
  title: string;
  body: string;
};

export const steps: Step[] = [
  {
    title: "Pick a destination",
    body: "Choose the country you’re flying to and how much data you need.",
  },
  {
    title: "Scan the QR",
    body: "Your eSIM arrives instantly. Scan it once at home, on Wi‑Fi.",
  },
  {
    title: "Land connected",
    body: "Turn on your Route66 line when you arrive. Your home number keeps working for calls and texts.",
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

export const navLinks = [
  { href: "#destinations", label: "Destinations" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#plans", label: "Plans" },
];

export const footerLinks = [
  { href: "#destinations", label: "Destinations" },
  { href: "#plans", label: "Plans" },
  { href: "#support", label: "Support" },
  { href: "#privacy", label: "Privacy" },
];
