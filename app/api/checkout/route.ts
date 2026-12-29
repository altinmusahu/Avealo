import { checkoutLimiter, checkoutService } from "@/server/container";
import { TooManyRequestsError, UnauthorizedError } from "@/server/core/errors";
import { created, parseBody, route } from "@/server/core/http";
import { getClientMeta } from "@/server/modules/auth/auth.cookie";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";
import { checkoutSchema } from "@/server/modules/orders/orders.schema";
import { paymentContext } from "@/server/modules/orders/payment-context";

/**
 * Starts checkout for one eSIM: creates the order and returns the Paysera
 * payment page URL. Signed-in customers buy on their account; anyone else gives
 * an email and buys as a guest.
 */
export const POST = route(async (req) => {
  const session = await getCurrentSession();
  const limit = checkoutLimiter.hit(getClientMeta(req).ipAddress ?? session?.user.id ?? "guest");
  if (!limit.allowed) throw new TooManyRequestsError(undefined, limit.retryAfterSeconds);

  const input = await parseBody(req, checkoutSchema);
  const buyer = session
    ? { id: session.user.id, email: session.user.email }
    : input.email
      ? { id: null, email: input.email }
      : null;
  // Neither signed in nor a guest email: 401, which tells the mobile app its session ended.
  if (!buyer) throw new UnauthorizedError("Sign in or enter your email to check out");

  // The plan must be one this destination actually sells; the price is always ours, never the request's.
  const product = await checkoutService.planProduct(input.destination, input.planId);
  const { origin, language, country, locale } = paymentContext(req);
  return created(
    await checkoutService.startCheckout(buyer, product, origin, language, {
      method: input.method,
      country,
      locale,
      shownPriceMinor: input.priceMinor,
    }),
  );
});
