import { ForbiddenError, NotFoundError } from "@/server/core/errors";
import { ok, parseParams, route } from "@/server/core/http";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { getOrder } from "@/server/modules/orders/account.queries";
import { orderIdParams } from "@/server/modules/orders/orders.schema";

/** One of the signed-in customer's orders, with each eSIM's QR details once delivered. */
export const GET = route<RouteContext<"/api/users/me/orders/[id]">>(async (_req, ctx) => {
  const user = await requireUser();
  if (!user.emailVerified) throw new ForbiddenError("Verify your email to see your orders");
  const { id } = await parseParams(ctx.params, orderIdParams);
  // Scoped to the customer: someone else's order id reads as not found.
  const order = await getOrder(user.id, id);
  if (!order) throw new NotFoundError("Order");
  return ok(order);
});
