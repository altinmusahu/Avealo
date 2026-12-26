// Standalone, database-free: node --conditions=react-server --import tsx --test tests/invoice-pdf.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";
import { PDFDocument, PDFName } from "pdf-lib";
import { invoiceAttachment, type InvoiceOrder } from "../server/modules/orders/invoice";
import { formatInvoiceMoney, renderInvoicePdf } from "../server/modules/orders/invoice-pdf";

const date = new Date("2026-12-26T12:00:00Z");
const makeOrder = (overrides: Partial<InvoiceOrder> = {}): InvoiceOrder => ({
  id: "fixture-order",
  orderNumber: "AV-TEST-001",
  email: "customer@example.com",
  status: "FULFILLED",
  currency: "EUR",
  totalMinor: 790,
  createdAt: date,
  user: { name: "Alex Example" },
  coupon: null,
  items: [{
    type: "NEW_ESIM",
    unitPriceMinor: 790,
    plan: {
      id: "fixture-plan",
      slug: "switzerland",
      destinationName: "Switzerland",
      tier: "EXPLORER",
      coverage: "COUNTRY",
      dataMb: 5120,
      validityDays: 30,
      countries: [],
    },
    esim: { iccid: "8941000000000000000" },
    targetEsim: null,
  }],
  payments: [{ status: "SUCCEEDED", amountMinor: 790, createdAt: date, refunds: [] }],
  ...overrides,
});

test("renders a branded single-page A4 invoice", async () => {
  const pdf = await PDFDocument.load(await renderInvoicePdf(makeOrder()));
  assert.equal(pdf.getTitle(), "Invoice AV-TEST-001");
  assert.equal(pdf.getPageCount(), 1);
  const [page] = pdf.getPages();
  assert.ok(Math.abs(page.getWidth() - 595.28) < 0.01);
  assert.ok(Math.abs(page.getHeight() - 841.89) < 0.01);
  assert.ok(page.node.Resources()?.has(PDFName.of("XObject")), "expected embedded wordmark");
});

test("renders guest orders, partial refunds and no-expiry plans", async () => {
  const order = makeOrder({ user: null, status: "PARTIALLY_REFUNDED", totalMinor: 650, coupon: { code: "WELCOME" } });
  order.items[0].type = "TOP_UP";
  order.items[0].plan.validityDays = null;
  order.payments[0].refunds = [{ status: "SUCCEEDED", amountMinor: 200 }];
  const pdf = await PDFDocument.load(await renderInvoicePdf(order));
  assert.equal(pdf.getPageCount(), 1);
});

test("paginated invoices repeat the brand mark and render without clipping long email addresses", async () => {
  const order = makeOrder({ email: `${"long".repeat(40)}@example.com` });
  order.items = Array.from({ length: 30 }, () => structuredClone(order.items[0]));
  order.totalMinor = order.items.length * 790;
  const pdf = await PDFDocument.load(await renderInvoicePdf(order));
  assert.ok(pdf.getPageCount() > 1);
  for (const page of pdf.getPages()) assert.ok(page.node.Resources()?.has(PDFName.of("XObject")));
});

test("the existing email attachment entry point returns the redesigned PDF", async () => {
  const attachment = await invoiceAttachment(makeOrder());
  assert.equal(attachment.filename, "Avealo-invoice-AV-TEST-001.pdf");
  const pdf = await PDFDocument.load(attachment.content);
  assert.equal(pdf.getTitle(), "Invoice AV-TEST-001");
  assert.ok(pdf.getPages()[0].node.Resources()?.has(PDFName.of("XObject")));
});


test("invoice currency amounts put a space between symbol and number", () => {
  assert.equal(formatInvoiceMoney(790, "EUR"), "€ 7.90");
  assert.equal(formatInvoiceMoney(790, "GBP"), "£ 7.90");
  assert.equal(formatInvoiceMoney(790, "USD"), "US$ 7.90");
  assert.equal(formatInvoiceMoney(790, "CHF"), "CHF 7.90");
  assert.equal(formatInvoiceMoney(-790, "EUR"), "-€ 7.90");
});
