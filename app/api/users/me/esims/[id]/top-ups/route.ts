import { checkoutLimiter, checkoutService, topUpService } from "@/server/container";
import { AppError, ForbiddenError, TooManyRequestsError } from "@/server/core/errors";
import { created, parseBody, parseParams, route } from "@/server/core/http";
import { getClientMeta } from "@/server/modules/auth/auth.cookie";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { esimIdParams, topUpSchema } from "@/server/modules/orders/orders.schema";
import { paymentContext } from "@/server/modules/orders/payment-context";

/** Starts paying for more data on one of the customer's eSIMs. The data is added once Paysera confirms. */
export const POST = route<RouteContext<"/api/users/me/esims/[id]/top-ups">>(async (req, ctx) => {
  const user = await requireUser();
  if (!user.emailVerified) throw new ForbiddenError("Verify your email to top up");
  const limit = checkoutLimiter.hit(getClientMeta(req).ipAddress ?? user.id);
  if (!limit.allowed) throw new TooManyRequestsError(undefined, limit.retryAfterSeconds);

  const { id } = await parseParams(ctx.params, esimIdParams);
  const input = await parseBody(req, topUpSchema);
  const product = await topUpService.product(user.id, id, input.optionId).catch((error: Error) => {
    if (error instanceof AppError) throw error;
    console.error("Top-up unavailable:", error.message);
    throw new AppError(503, "TOP_UP_UNAVAILABLE", "Top-ups aren’t available right now. Please try again in a moment.");
  });
  const { origin, language, country, locale } = paymentContext(req);
  return created(
    await checkoutService.startCheckout({ id: user.id, email: user.email }, product, origin, language, {
      method: input.method,
      country,
      locale,
      shownPriceMinor: input.priceMinor,
    }),
  );
});
