import { topUpService } from "@/server/container";
import { ForbiddenError, NotFoundError } from "@/server/core/errors";
import { ok, parseParams, route } from "@/server/core/http";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { getEsim } from "@/server/modules/orders/account.queries";
import { esimIdParams } from "@/server/modules/orders/orders.schema";

/** One of the signed-in customer's eSIMs, with its activation code and the top-ups it accepts. */
export const GET = route<RouteContext<"/api/users/me/esims/[id]">>(async (_req, ctx) => {
  const user = await requireUser();
  if (!user.emailVerified) throw new ForbiddenError("Verify your email to see your eSIMs");
  const { id } = await parseParams(ctx.params, esimIdParams);
  // Scoped to the customer: someone else's eSIM reads as not found.
  const esim = await getEsim(user.id, id);
  if (!esim) throw new NotFoundError("eSIM");
  return ok({ ...esim, topUpOptions: await topUpService.options(user.id, id) });
});
