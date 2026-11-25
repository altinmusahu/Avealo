import { db } from "@/lib/db";
import { NotFoundError } from "@/server/core/errors";
import { parseParams, route } from "@/server/core/http";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { findInvoiceOrder, invoiceFilename, renderInvoicePdf } from "@/server/modules/orders/invoice";
import { orderIdParams } from "@/server/modules/orders/orders.schema";

/** The signed-in customer's invoice for one of their paid orders, as a PDF download. */
export const GET = route<RouteContext<"/api/orders/[id]/invoice">>(async (_req, ctx) => {
  const user = await requireUser();
  const { id } = await parseParams(ctx.params, orderIdParams);
  // Scoped to the customer: someone else's order id reads as not found.
  const order = await findInvoiceOrder(db, id, user.id);
  if (!order) throw new NotFoundError("Invoice");

  const pdf = await renderInvoicePdf(order);
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoiceFilename(order.orderNumber)}"`,
      "Cache-Control": "private, no-store",
    },
  });
});
