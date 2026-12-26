import type { CatalogueEntry } from "@/lib/catalogue";
import type { Currency, EsimStatus, FulfilmentStatus, OrderStatus } from "@/lib/generated/prisma/enums";

/** Colour of a destination's code tile (matches the boarding-pass themes). */
export type DestinationTone = "red" | "ink" | "sea" | "sun" | "peach" | "sand";

export type EsimSummary = {
  id: string;
  countryName: string;
  /** Three-letter tile label, e.g. "ZRH". */
  code: string;
  /** ISO 3166 alpha-2 code for the flag ("ch"); null for regional and global plans. */
  flagCode?: string | null;
  tone: DestinationTone;
  planName: string;
  /** null = unlimited. */
  dataTotalMb: number | null;
  dataUsedMb: number;
  /** null = never expires. */
  validityDays: number | null;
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
  /** Download link for the order's PDF invoice; null when the order has none (unpaid). */
  invoiceUrl: string | null;
};

/** One eSIM bought in an order, with the eSIM itself once it's delivered. */
export type OrderLine = {
  id: string;
  /** e.g. "Japan · Nomad 10 GB". */
  label: string;
  countryName: string;
  /** ISO 3166 alpha-2 code for the flag ("jp"); null for regional and global plans. */
  flagCode: string | null;
  /** null = unlimited. */
  dataTotalMb: number | null;
  /** null = never expires. */
  validityDays: number | null;
  priceMinor: number;
  /** PENDING / PROCESSING while the eSIM is being issued, then FULFILLED or FAILED. */
  status: FulfilmentStatus;
  esim: {
    id: string;
    iccid: string;
    /** LPA activation string: what the QR code encodes. */
    lpaString: string;
    status: EsimStatus;
  } | null;
};

export type OrderDetail = OrderSummary & {
  /** Where the eSIM and invoice were emailed. */
  email: string;
  items: OrderLine[];
};

export type DestinationShortcut = Pick<CatalogueEntry, "slug" | "code" | "name" | "kind">;

/** One line in an eSIM's history: the original purchase or a top-up. */
export type EsimHistoryEntry = {
  id: string;
  kind: "PURCHASE" | "TOP_UP";
  /** null = unlimited. */
  dataMb: number | null;
  /** Paid, but the data isn't on the eSIM yet. */
  pending: boolean;
  createdAt: Date;
  orderNumber: string;
  amountMinor: number;
  currency: Currency;
  /** Download link for the PDF invoice of the order behind this entry. */
  invoiceUrl?: string | null;
};

export type TopUpOption = {
  id: string;
  /** null = unlimited. */
  dataMb: number | null;
  /** null = never expires. */
  extraDays: number | null;
  priceMinor: number;
  currency: Currency;
};

export type EsimDetail = EsimSummary & {
  /** null while the provider is still assigning one. */
  iccid: string | null;
  /** LPA activation string for the QR code; null while provisioning. */
  lpaString: string | null;
  /** For plans with calls and texts. */
  phoneNumber: string | null;
  orderNumber: string;
  purchasedAt: Date;
  usageUpdatedAt: Date | null;
  history: EsimHistoryEntry[];
};
