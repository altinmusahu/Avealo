import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { OrderItemType, OrderStatus, PaymentStatus, RefundStatus } from "@/lib/generated/prisma/enums";
import { planLabel } from "@/lib/admin/labels";
import { formatDate, formatMoney } from "@/lib/format";
import type { MailAttachment } from "@/server/core/mailer";
import { planSummarySelect } from "@/server/modules/admin/admin.shared";

/*
 * Customer invoices, as PDFs built on demand from the order. Nothing is stored:
 * the same order always renders the same invoice, for the account download
 * and for the attachment on the eSIM email.
 *
 * Seller details come from the environment, so they can be filled in once the
 * company is registered (see the [REGISTERED ADDRESS] placeholders in the terms):
 *   INVOICE_COMPANY_NAME     e.g. "Avealo L.L.C."
 *   INVOICE_COMPANY_ADDRESS  lines separated by "|", e.g. "Rr. Example 1|10000 Prishtina|Kosovo"
 *   INVOICE_COMPANY_NUMBER   business registration number
 *   INVOICE_VAT_NUMBER       VAT / tax number
 *   INVOICE_CONTACT_EMAIL    defaults to info@avealo.com
 */

/** Orders the customer has paid for. Unpaid and abandoned checkouts get no invoice. */
export const INVOICEABLE_STATUSES: OrderStatus[] = [
  OrderStatus.PAID,
  OrderStatus.FULFILLED,
  OrderStatus.PARTIALLY_FULFILLED,
  OrderStatus.FAILED,
  OrderStatus.REFUNDED,
  OrderStatus.PARTIALLY_REFUNDED,
];

const invoiceSelect = {
  id: true,
  orderNumber: true,
  email: true,
  status: true,
  currency: true,
  totalMinor: true,
  createdAt: true,
  user: { select: { name: true } },
  coupon: { select: { code: true } },
  items: {
    orderBy: { createdAt: "asc" },
    select: {
      type: true,
      unitPriceMinor: true,
      plan: { select: planSummarySelect },
      esim: { select: { iccid: true } },
      targetEsim: { select: { iccid: true } },
    },
  },
  payments: {
    orderBy: { createdAt: "asc" },
    select: {
      status: true,
      amountMinor: true,
      createdAt: true,
      refunds: { select: { status: true, amountMinor: true } },
    },
  },
} satisfies Prisma.OrderSelect;

export type InvoiceOrder = Prisma.OrderGetPayload<{ select: typeof invoiceSelect }>;

/** The order behind an invoice, or null when it doesn't exist or isn't paid. Pass `userId` to scope it to one customer. */
export async function findInvoiceOrder(db: PrismaClient, orderId: string, userId?: string): Promise<InvoiceOrder | null> {
  return db.order.findFirst({
    where: { id: orderId, status: { in: INVOICEABLE_STATUSES }, ...(userId ? { userId } : {}) },
    select: invoiceSelect,
  });
}

export const invoiceFilename = (orderNumber: string) => `Avealo-invoice-${orderNumber}.pdf`;

/** The invoice as an email attachment. */
export async function invoiceAttachment(order: InvoiceOrder): Promise<MailAttachment> {
  return { filename: invoiceFilename(order.orderNumber), content: await renderInvoicePdf(order) };
}

/**
 * The invoice to attach to an order's eSIM email, or undefined if it can't be
 * built — the eSIM details matter more, so they go out without it.
 */
export async function invoiceAttachmentFor(db: PrismaClient, orderId: string): Promise<MailAttachment | undefined> {
  try {
    const order = await findInvoiceOrder(db, orderId);
    return order ? await invoiceAttachment(order) : undefined;
  } catch (error) {
    console.error(`Invoice for order ${orderId} couldn’t be generated:`, error);
    return undefined;
  }
}

/** Where the account pages link to download an order's invoice. */
export const invoicePath = (orderId: string) => `/api/orders/${encodeURIComponent(orderId)}/invoice/`;

// ─── PDF ────────────────────────────────────────────────────────────────────

const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 48;
const RIGHT = A4.width - MARGIN;

const hex = (value: string): RGB => {
  const n = parseInt(value.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
const INK = hex("#0f1533");
const SOFT = hex("#5b6180");
const MUTE = hex("#8a8fa8");
const BRAND = hex("#5b5ce6");
const LINE = hex("#e4e7f6");
const PANEL = hex("#f5f7fc");
const GREEN = hex("#137247");
const GREEN_SOFT = hex("#e1f6ec");

function seller() {
  const env = (key: string) => process.env[key]?.trim() || "";
  return {
    name: env("INVOICE_COMPANY_NAME") || "Avealo",
    address: env("INVOICE_COMPANY_ADDRESS").split("|").map((line) => line.trim()).filter(Boolean),
    companyNumber: env("INVOICE_COMPANY_NUMBER"),
    vatNumber: env("INVOICE_VAT_NUMBER"),
    email: env("INVOICE_CONTACT_EMAIL") || "info@avealo.com",
  };
}

function totals(order: InvoiceOrder) {
  const subtotal = order.items.reduce((sum, item) => sum + item.unitPriceMinor, 0);
  const succeeded = order.payments.filter((payment) => payment.status === PaymentStatus.SUCCEEDED);
  const paid = succeeded.reduce((sum, payment) => sum + payment.amountMinor, 0);
  const refunded = succeeded
    .flatMap((payment) => payment.refunds)
    .filter((refund) => refund.status === RefundStatus.SUCCEEDED)
    .reduce((sum, refund) => sum + refund.amountMinor, 0);
  return {
    subtotal,
    discount: Math.max(0, subtotal - order.totalMinor),
    total: order.totalMinor,
    refunded,
    /** Invoice date: when the money arrived (the order date for free test orders). */
    issuedAt: succeeded[0]?.createdAt ?? order.createdAt,
  };
}

/**
 * The PDF standard fonts only cover Windows-1252. Anything else (ş, ğ, emoji…)
 * is reduced to its base letter, or "?" when there's none.
 */
function safeText(font: PDFFont, text: string) {
  const supported = new Set(font.getCharacterSet());
  return [...text.replace(/[  ]/g, " ")]
    .map((char) => {
      if (supported.has(char.codePointAt(0)!)) return char;
      const base = char.normalize("NFD").replace(/[̀-ͯ]/g, "");
      return base && [...base].every((c) => supported.has(c.codePointAt(0)!)) ? base : "?";
    })
    .join("");
}

/** Splits text into lines no wider than `maxWidth`. */
function wrap(font: PDFFont, text: string, size: number, maxWidth: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && font.widthOfTextAtSize(next, size) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

type TextOptions = { font: PDFFont; size: number; color?: RGB; align?: "left" | "right" };

export async function renderInvoicePdf(order: InvoiceOrder): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const from = seller();
  pdf.setTitle(`Invoice ${order.orderNumber}`);
  pdf.setAuthor(from.name);
  pdf.setSubject(`Avealo order ${order.orderNumber}`);
  pdf.setCreator("Avealo");
  pdf.setProducer("Avealo");

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page: PDFPage = pdf.addPage([A4.width, A4.height]);

  /** Draws one line with its baseline at `y`; `x` is the right edge when right-aligned. */
  const text = (value: string, x: number, y: number, { font, size, color = INK, align = "left" }: TextOptions) => {
    const safe = safeText(font, value);
    const left = align === "right" ? x - font.widthOfTextAtSize(safe, size) : x;
    page.drawText(safe, { x: left, y, size, font, color });
  };
  const rule = (y: number, color = LINE) =>
    page.drawLine({ start: { x: MARGIN, y }, end: { x: RIGHT, y }, thickness: 0.8, color });

  const money = (minor: number) => formatMoney(minor, order.currency);
  const { subtotal, discount, total, refunded, issuedAt } = totals(order);

  // ── Header: seller on the left, invoice facts on the right ──
  let y = A4.height - MARGIN - 8;
  text("Avealo", MARGIN, y, { font: bold, size: 24, color: BRAND });
  text("INVOICE", RIGHT, y, { font: bold, size: 20, align: "right" });

  y -= 22;
  const sellerLines = [
    ...(from.name !== "Avealo" ? [from.name] : []),
    ...from.address,
    from.email,
    ...(from.companyNumber ? [`Company no. ${from.companyNumber}`] : []),
    ...(from.vatNumber ? [`VAT no. ${from.vatNumber}`] : []),
  ];
  let sellerY = y;
  for (const line of sellerLines) {
    text(line, MARGIN, sellerY, { font: regular, size: 9.5, color: SOFT });
    sellerY -= 13;
  }

  const facts: [string, string][] = [
    ["Invoice no.", order.orderNumber],
    ["Invoice date", formatDate(issuedAt)],
    ["Order date", formatDate(order.createdAt)],
  ];
  let factsY = y;
  for (const [label, value] of facts) {
    text(label, RIGHT - 110, factsY, { font: regular, size: 9.5, color: SOFT, align: "right" });
    text(value, RIGHT, factsY, { font: bold, size: 9.5, align: "right" });
    factsY -= 14;
  }

  const fullyRefunded = order.status === OrderStatus.REFUNDED;
  const badge = fullyRefunded ? "REFUNDED" : "PAID";
  const badgeWidth = bold.widthOfTextAtSize(badge, 9) + 18;
  page.drawRectangle({
    x: RIGHT - badgeWidth,
    y: factsY - 8,
    width: badgeWidth,
    height: 18,
    color: fullyRefunded ? PANEL : GREEN_SOFT,
  });
  text(badge, RIGHT - 9, factsY - 2.5, { font: bold, size: 9, color: fullyRefunded ? SOFT : GREEN, align: "right" });
  factsY -= 22;

  // ── Bill to ──
  y = Math.min(sellerY, factsY) - 18;
  text("BILLED TO", MARGIN, y, { font: bold, size: 8.5, color: MUTE });
  y -= 15;
  if (order.user?.name) {
    text(order.user.name, MARGIN, y, { font: bold, size: 11 });
    y -= 14;
  }
  text(order.email, MARGIN, y, { font: regular, size: 10, color: order.user?.name ? SOFT : INK });
  y -= 30;

  // ── Line items ──
  const COL_QTY = RIGHT - 190;
  const COL_UNIT = RIGHT - 95;
  const DESC_WIDTH = COL_QTY - MARGIN - 40;

  page.drawRectangle({ x: MARGIN, y: y - 8, width: RIGHT - MARGIN, height: 24, color: PANEL });
  text("Description", MARGIN + 10, y, { font: bold, size: 9, color: SOFT });
  text("Qty", COL_QTY, y, { font: bold, size: 9, color: SOFT, align: "right" });
  text("Unit price", COL_UNIT, y, { font: bold, size: 9, color: SOFT, align: "right" });
  text("Amount", RIGHT - 10, y, { font: bold, size: 9, color: SOFT, align: "right" });
  y -= 30;

  for (const item of order.items) {
    const title = `${planLabel(item.plan)} eSIM${item.type === OrderItemType.TOP_UP ? " top-up" : ""}`;
    const iccid = item.esim?.iccid ?? item.targetEsim?.iccid;
    const detail = [`Valid ${item.plan.validityDays} days`, iccid ? `ICCID ${iccid}` : null].filter(Boolean).join(" · ");
    const titleLines = wrap(bold, safeText(bold, title), 10.5, DESC_WIDTH);
    const detailLines = wrap(regular, safeText(regular, detail), 9, DESC_WIDTH);
    const height = titleLines.length * 14 + detailLines.length * 12 + 10;

    // Keep room under the last item for the totals and the footer.
    if (y - height < MARGIN + 200) {
      page = pdf.addPage([A4.width, A4.height]);
      y = A4.height - MARGIN;
    }

    text("1", COL_QTY, y, { font: regular, size: 10.5, align: "right" });
    text(money(item.unitPriceMinor), COL_UNIT, y, { font: regular, size: 10.5, align: "right" });
    text(money(item.unitPriceMinor), RIGHT - 10, y, { font: bold, size: 10.5, align: "right" });
    for (const line of titleLines) {
      text(line, MARGIN + 10, y, { font: bold, size: 10.5 });
      y -= 14;
    }
    for (const line of detailLines) {
      text(line, MARGIN + 10, y, { font: regular, size: 9, color: SOFT });
      y -= 12;
    }
    y -= 4;
    rule(y);
    y -= 20;
  }

  // ── Totals ──
  const LABEL_X = RIGHT - 120;
  const row = (label: string, value: string, strong = false) => {
    text(label, LABEL_X, y, { font: strong ? bold : regular, size: strong ? 11.5 : 10, color: strong ? INK : SOFT, align: "right" });
    text(value, RIGHT - 10, y, { font: strong ? bold : regular, size: strong ? 11.5 : 10, align: "right" });
    y -= strong ? 20 : 16;
  };

  row("Subtotal", money(subtotal));
  if (discount > 0) row(order.coupon ? `Discount (${order.coupon.code})` : "Discount", `-${money(discount)}`);
  y -= 2;
  page.drawLine({ start: { x: LABEL_X - 80, y: y + 10 }, end: { x: RIGHT, y: y + 10 }, thickness: 0.8, color: LINE });
  y -= 4;
  row("Total", money(total), true);
  row("Amount paid", money(total));
  if (refunded > 0) row("Refunded", `-${money(refunded)}`);

  // ── Footer ──
  const notes = [
    "Prices include VAT where applicable.",
    "Payment received by card. This invoice was issued electronically and is valid without a signature.",
    `Questions about this invoice? Email ${from.email} and quote ${order.orderNumber}.`,
  ];
  let noteY = MARGIN + 40;
  rule(noteY + 18);
  for (const note of notes) {
    text(note, MARGIN, noteY, { font: regular, size: 8.5, color: SOFT });
    noteY -= 12;
  }
  text("Thank you for travelling with Avealo.", MARGIN, noteY - 4, { font: bold, size: 9, color: BRAND });

  return pdf.save();
}
