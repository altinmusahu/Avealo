import "server-only";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { OrderStatus } from "@/lib/generated/prisma/enums";
import type { MailAttachment } from "@/server/core/mailer";
import { planSummarySelect } from "@/server/modules/admin/admin.shared";
import { renderInvoicePdf } from "./invoice-pdf";

export { renderInvoicePdf } from "./invoice-pdf";

/*
 * Customer invoices, as PDFs built on demand from the order. Nothing is stored:
 * the same order always renders the same invoice, for the account download
 * and for the attachment on the eSIM email.
 *
 * Seller details come from the environment, so they can be filled in once the
 * company is registered:
 *   INVOICE_COMPANY_NAME     e.g. "Avealo L.L.C."
 *   INVOICE_COMPANY_ADDRESS  lines separated by "|", e.g. "Rr. Example 1|10000 Prishtina|Kosovo"
 *   INVOICE_COMPANY_NUMBER   NUI, the Kosovo business number (shown as "NUI …")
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
