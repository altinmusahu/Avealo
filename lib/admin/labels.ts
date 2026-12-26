/**
 * Display labels for the admin panel, shared by server and client components.
 * Enum values arrive as plain strings so this file stays import-free.
 */
import { formatGb } from "@/lib/format";

export type Tone = "green" | "red" | "amber" | "gray" | "brand";

const TONES: Record<string, Tone> = {
  // Orders
  PENDING: "amber",
  PAID: "green",
  FULFILLED: "green",
  PARTIALLY_FULFILLED: "gray",
  FAILED: "red",
  CANCELLED: "gray",
  REFUNDED: "gray",
  PARTIALLY_REFUNDED: "gray",
  // Payments / items / refunds
  PROCESSING: "amber",
  REQUIRES_ACTION: "amber",
  SUCCEEDED: "green",
  // eSIMs
  PROVISIONING: "amber",
  READY: "gray",
  ACTIVE: "green",
  DEPLETED: "red",
  EXPIRED: "gray",
  // Fulfilments
  SUBMITTING: "amber",
  AWAITING_BALANCE: "red",
  UNKNOWN: "red",
  NEEDS_REVIEW: "red",
  // Supplier refunds
  REQUESTED: "amber",
  ACCEPTED: "amber",
  CREDITED: "green",
  REJECTED: "red",
  // Webhooks
  RECEIVED: "amber",
  PROCESSED: "green",
  IGNORED: "gray",
  // Coupons
  EXHAUSTED: "amber",
  // Support chats
  OPEN: "green",
  CLOSED: "gray",
};

export function statusTone(status: string): Tone {
  return TONES[status] ?? "gray";
}

/** "PARTIALLY_FULFILLED" → "Partially fulfilled", "REQUIRES_ACTION" → "Requires action" */
export function humanize(value: string) {
  const text = value.toLowerCase().replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const SOURCE_LABELS: Record<string, string> = {
  WEB: "Web",
  IOS: "iOS app",
  ANDROID: "Android app",
  ADMIN: "Admin",
};

export const WEBHOOK_SOURCE_LABELS: Record<string, string> = {
  PAYSERA: "Paysera",
  KEEPGO: "Keepgo",
  ESIM_PROVIDER: "Previous supplier",
};

/** "5 GB", "500 MB", "Unlimited" */
export function dataLabel(mb: number | null) {
  if (mb === null) return "Unlimited";
  return mb < 1024 ? `${mb} MB` : `${formatGb(mb)} GB`;
}

export type PlanForLabel = {
  slug: string;
  /** Set on multi-country plans: "Europe No Expiry". */
  destinationName?: string | null;
  tier: string;
  coverage: string;
  dataMb: number | null;
  countries: { country: { name: string; isoCode: string; region: { name: string } | null } }[];
};

/** "Italy", "Europe", "Global" */
export function planDestination(plan: PlanForLabel) {
  if (plan.destinationName) return plan.destinationName;
  if (plan.coverage === "GLOBAL") return "Global";
  const first = plan.countries[0]?.country;
  if (plan.coverage === "REGIONAL") return first?.region?.name ?? "Regional";
  return first?.name ?? plan.slug;
}

/** "Explorer 5 GB" */
export function planProduct(plan: Pick<PlanForLabel, "tier" | "dataMb">) {
  return `${humanize(plan.tier)} ${dataLabel(plan.dataMb)}`;
}

/** "Italy · Explorer 5 GB" */
export function planLabel(plan: PlanForLabel) {
  return `${planDestination(plan)} · ${planProduct(plan)}`;
}

/** 4821000, "EUR" → "€48,210" (KPI-sized figures drop the cents). */
export function formatMoneyWhole(minor: number, currency: string) {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

/** "pi_3QxYz…2aLm" — long provider ids, shortened for tables. */
export function shortId(id: string, head = 5, tail = 4) {
  return id.length <= head + tail + 1 ? id : `${id.slice(0, head)}…${id.slice(-tail)}`;
}
