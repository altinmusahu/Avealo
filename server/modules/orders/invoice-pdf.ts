import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";
import sharp from "sharp";
import { planLabel } from "@/lib/admin/labels";
import { LEAF, WORD } from "@/lib/brand-logo";
import { formatDate, formatMoney, validityLabel } from "@/lib/format";
import type { InvoiceOrder } from "./invoice";

const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 48;
const RIGHT = A4.width - MARGIN;

const hex = (value: string): RGB => {
  const n = parseInt(value.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
const INK = hex("#0f1533");
const SOFT = hex("#5b6180");
const BRAND = hex("#1a2463");
const TEAL = hex("#34c5b2");
const LINE = hex("#e4e7f6");
const PANEL = hex("#f5f7fc");
const GREEN = hex("#137247");
const GREEN_SOFT = hex("#e1f6ec");

function seller() {
  const env = (key: string) => process.env[key]?.trim() || "";
  return {
    name: env("INVOICE_COMPANY_NAME") || "Avealo",
    companyNumber: env("INVOICE_COMPANY_NUMBER"),
    vatNumber: env("INVOICE_VAT_NUMBER"),
    email: env("INVOICE_CONTACT_EMAIL") || "info@avealo.com",
  };
}

/** Space currency symbols from the amount in PDFs without altering account formatting. */
export function formatInvoiceMoney(minor: number, currency: InvoiceOrder["currency"]) {
  return formatMoney(minor, currency).replace(/[\u00a0\u202f]/g, " ").replace(/([€£$])(?=\d)/g, "$1 ");
}

function totals(order: InvoiceOrder) {
  const subtotal = order.items.reduce((sum, item) => sum + item.unitPriceMinor, 0);
  const succeeded = order.payments.filter((payment) => payment.status === "SUCCEEDED");
  const refunded = succeeded
    .flatMap((payment) => payment.refunds)
    .filter((refund) => refund.status === "SUCCEEDED")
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
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const char of word) {
      if (line && font.widthOfTextAtSize(line + char, size) > maxWidth) {
        lines.push(line);
        line = "";
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

type TextOptions = { font: PDFFont; size: number; color?: RGB; align?: "left" | "right" };

/** The identical wordmark used on the website, with a transparent background.
 * Rasterized locally at print resolution rather than fetched over the network.
 */
const wordmarkSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="185" viewBox="116 114 1258 323"><path fill="#1a2463" fill-rule="evenodd" d="${WORD}"/><path fill="#34c5b2" d="${LEAF}"/></svg>`;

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
  const logo = await pdf.embedPng(await sharp(Buffer.from(wordmarkSvg)).png().toBuffer());
  const logoSize = logo.scaleToFit(132, 36);
  const width = RIGHT - MARGIN;
  const bottom = 112;
  let page!: PDFPage;
  let y = 0;

  const text = (value: string, x: number, baseline: number, { font, size, color = INK, align = "left" }: TextOptions) => {
    const safe = safeText(font, value);
    const left = align === "right" ? x - font.widthOfTextAtSize(safe, size) : x;
    page.drawText(safe, { x: left, y: baseline, size, font, color });
  };
  const lines = (value: string, x: number, baseline: number, maxWidth: number, options: TextOptions, leading = 14) => {
    for (const line of wrap(options.font, safeText(options.font, value), options.size, maxWidth)) {
      text(line, x, baseline, options);
      baseline -= leading;
    }
    return baseline;
  };
  const rule = (baseline: number, color = LINE) =>
    page.drawLine({ start: { x: MARGIN, y: baseline }, end: { x: RIGHT, y: baseline }, thickness: 0.75, color });

  const money = (minor: number) => formatInvoiceMoney(minor, order.currency);
  const { subtotal, discount, total, refunded, issuedAt } = totals(order);
  const refundStatus = order.status === "REFUNDED" || order.status === "PARTIALLY_REFUNDED";
  const badge = order.status === "REFUNDED" ? "REFUNDED" : order.status === "PARTIALLY_REFUNDED" ? "PARTIALLY REFUNDED" : "PAID";

  const newPage = (continuation = false) => {
    page = pdf.addPage([A4.width, A4.height]);
    page.drawRectangle({ x: 0, y: A4.height - 5, width: A4.width, height: 5, color: BRAND });
    page.drawRectangle({ x: MARGIN, y: A4.height - 5, width: 52, height: 5, color: TEAL });
    page.drawImage(logo, { x: MARGIN, y: A4.height - 77, ...logoSize });
    text(continuation ? "INVOICE / CONTINUED" : "INVOICE", RIGHT, A4.height - 62, {
      font: bold, size: continuation ? 14 : 26, color: BRAND, align: "right",
    });
    const badgeWidth = bold.widthOfTextAtSize(badge, 8.5) + 20;
    if (!continuation) {
      page.drawRectangle({ x: RIGHT - badgeWidth, y: A4.height - 91, width: badgeWidth, height: 19, color: refundStatus ? PANEL : GREEN_SOFT });
      text(badge, RIGHT - 10, A4.height - 84, { font: bold, size: 8.5, color: refundStatus ? SOFT : GREEN, align: "right" });
    }
    rule(A4.height - 105);
    y = A4.height - 128;
  };
  newPage();

  // A full-width invoice reference band, then the two parties.
  const facts: [string, string][] = [
    ["INVOICE NO.", order.orderNumber],
    ["INVOICE DATE", formatDate(issuedAt)],
    ["ORDER DATE", formatDate(order.createdAt)],
  ];
  const factWidth = width / facts.length;
  const factValues = facts.map(([, value]) => wrap(bold, safeText(bold, value), 11, factWidth - 24));
  const factHeight = 46 + (Math.max(...factValues.map((value) => value.length)) - 1) * 14;
  page.drawRectangle({ x: MARGIN, y: y - factHeight + 10, width, height: factHeight, color: PANEL });
  facts.forEach(([label], i) => {
    const x = MARGIN + i * factWidth + 12;
    text(label, x, y - 5, { font: bold, size: 8.5, color: SOFT });
    factValues[i].forEach((line, index) => text(line, x, y - 23 - index * 14, { font: bold, size: 11 }));
  });
  y -= factHeight + 16;

  const partyWidth = (width - 28) / 2;
  const partyX = MARGIN + partyWidth + 28;
  text("ISSUED BY", MARGIN, y, { font: bold, size: 9, color: BRAND });
  text("BILLED TO", partyX, y, { font: bold, size: 9, color: BRAND });
  let sellerY = lines(from.name, MARGIN, y - 19, partyWidth, { font: bold, size: 12 }, 16);
  for (const line of [
    from.email,
    ...(from.companyNumber ? [`NUI ${from.companyNumber}`] : []),
    ...(from.vatNumber ? [`VAT no. ${from.vatNumber}`] : []),
  ]) {
    sellerY = lines(line, MARGIN, sellerY, partyWidth, { font: regular, size: 9.5, color: SOFT });
  }
  let customerY = y - 19;
  if (order.user?.name) customerY = lines(order.user.name, partyX, customerY, partyWidth, { font: bold, size: 12 }, 16);
  customerY = lines(order.email, partyX, customerY, partyWidth, { font: regular, size: 10, color: SOFT });
  y = Math.min(sellerY, customerY) - 25;

  const COL_QTY = RIGHT - 190;
  const COL_UNIT = RIGHT - 100;
  const DESC_WIDTH = COL_QTY - MARGIN - 32;
  const tableHeader = () => {
    page.drawRectangle({ x: MARGIN, y: y - 12, width, height: 29, color: BRAND });
    const opts = { font: bold, size: 9, color: rgb(1, 1, 1) };
    text("DESCRIPTION", MARGIN + 12, y, opts);
    text("QTY", COL_QTY, y, { ...opts, align: "right" });
    text("UNIT PRICE", COL_UNIT, y, { ...opts, align: "right" });
    text("AMOUNT", RIGHT - 12, y, { ...opts, align: "right" });
    y -= 32;
  };
  if (y < bottom + 90) newPage(true);
  tableHeader();

  for (const item of order.items) {
    const title = `${planLabel(item.plan)} eSIM${item.type === "TOP_UP" ? " top-up" : ""}`;
    const iccid = item.esim?.iccid ?? item.targetEsim?.iccid;
    const detail = [item.plan.validityDays === null ? validityLabel(null) : `Valid ${validityLabel(item.plan.validityDays)}`, iccid ? `ICCID ${iccid}` : null].filter(Boolean).join(" · ");
    const titleLines = wrap(bold, safeText(bold, title), 10.5, DESC_WIDTH);
    const detailLines = wrap(regular, safeText(regular, detail), 9, DESC_WIDTH);
    const rowHeight = titleLines.length * 14 + detailLines.length * 12 + 16;
    if (y - rowHeight < bottom) {
      newPage(true);
      tableHeader();
    }
    text("1", COL_QTY, y, { font: regular, size: 10.5, align: "right" });
    text(money(item.unitPriceMinor), COL_UNIT, y, { font: regular, size: 10, align: "right" });
    text(money(item.unitPriceMinor), RIGHT - 12, y, { font: bold, size: 10, align: "right" });
    for (const line of titleLines) {
      text(line, MARGIN + 12, y, { font: bold, size: 10.5 });
      y -= 14;
    }
    for (const line of detailLines) {
      text(line, MARGIN + 12, y, { font: regular, size: 9, color: SOFT });
      y -= 12;
    }
    y -= 2;
    rule(y);
    y -= 14;
  }

  // Keep the totals + notes together on the last page. Wrap coupon codes and
  // contact details instead of clipping the customer's financial information.
  const summaryX = RIGHT - 260;
  const summaryLabelWidth = 140;
  const discountLabel = order.coupon ? `Discount (${order.coupon.code})` : "Discount";
  const discountLines = discount > 0 ? wrap(regular, safeText(regular, discountLabel), 10, summaryLabelWidth) : [];
  const notes = [
    "Prices include VAT where applicable.",
    "Payment received by card. This invoice was issued electronically and is valid without a signature.",
    `Questions about this invoice? Email ${from.email} and quote ${order.orderNumber}.`,
  ];
  const noteLines = notes.flatMap((note) => wrap(regular, safeText(regular, note), 9, width));
  const summaryHeight = 140 + discountLines.length * 14 + (refunded > 0 ? 18 : 0) + noteLines.length * 13 + 30;
  if (y - summaryHeight < bottom) newPage(true);
  y -= 10;
  const row = (label: string, value: string, labelLines = [label]) => {
    text(value, RIGHT - 12, y, { font: bold, size: 10, align: "right" });
    for (const line of labelLines) {
      text(line, summaryX + 12, y, { font: regular, size: 10, color: SOFT });
      y -= 14;
    }
    y -= 4;
  };
  row("Subtotal", money(subtotal));
  if (discount > 0) row(discountLabel, `-${money(discount)}`, discountLines);
  y -= 19;
  page.drawRectangle({ x: summaryX, y: y - 19, width: RIGHT - summaryX, height: 44, color: PANEL });
  page.drawRectangle({ x: summaryX, y: y - 19, width: 3, height: 44, color: TEAL });
  text("TOTAL", summaryX + 12, y - 2, { font: bold, size: 11, color: BRAND });
  text(money(total), RIGHT - 12, y - 4, { font: bold, size: 21, color: BRAND, align: "right" });
  y -= 41;
  row("Amount paid", money(total));
  if (refunded > 0) row("Refunded", `-${money(refunded)}`);

  y -= 16;
  rule(y);
  y -= 19;
  for (const line of noteLines) {
    text(line, MARGIN, y, { font: regular, size: 9, color: SOFT });
    y -= 13;
  }
  text("Thank you for travelling with Avealo.", MARGIN, y - 8, { font: bold, size: 10, color: BRAND });

  // Consistent footer on all pages, including multi-item invoices.
  const pages = pdf.getPages();
  pages.forEach((current, index) => {
    page = current;
    rule(64);
    text("avealo.com", MARGIN, 46, { font: bold, size: 9, color: BRAND });
    lines(order.orderNumber, MARGIN + 112, 46, width - 170, { font: regular, size: 8.5, color: SOFT }, 10);
    text(`${index + 1} / ${pages.length}`, RIGHT, 46, { font: regular, size: 9, color: SOFT, align: "right" });
  });
  return pdf.save();
}
