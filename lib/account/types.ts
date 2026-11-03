import type { Currency, EsimStatus, OrderStatus } from "@/lib/generated/prisma/enums";

/** Colour of a destination's code tile (matches the boarding-pass themes). */
export type DestinationTone = "red" | "ink" | "sea" | "sun" | "peach" | "sand";

export type EsimSummary = {
  id: string;
  countryName: string;
  /** Three-letter tile label, e.g. "ZRH". */
  code: string;
  tone: DestinationTone;
  planName: string;
  /** null = unlimited. */
  dataTotalMb: number | null;
  dataUsedMb: number;
  validityDays: number;
  status: EsimStatus;
  /** Set once the eSIM is active and its validity clock is running. */
  expiresAt: Date | null;
};

export type OrderSummary = {
  id: string;
  orderNumber: string;
  createdAt: Date;
  /** One-line description, e.g. "Japan · Nomad 10 GB". */
  item: string;
  status: OrderStatus;
  totalMinor: number;
  currency: Currency;
};

export type DestinationShortcut = {
  slug: string;
  code: string;
  name: string;
  tone: DestinationTone;
};

export type AccountOverview = {
  esims: EsimSummary[];
  recentOrders: OrderSummary[];
  popularDestinations: DestinationShortcut[];
};
