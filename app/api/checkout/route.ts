import { z } from "zod";
import { findEntry } from "@/lib/catalogue";
import { SITE_URL } from "@/lib/site";
import { checkoutLimiter, checkoutService } from "@/server/container";
import { NotFoundError, TooManyRequestsError } from "@/server/core/errors";
import { created, parseBody, route } from "@/server/core/http";
import { getClientMeta } from "@/server/modules/auth/auth.cookie";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { getCatalogue, getMegaEsimPlans } from "@/server/modules/catalogue/megaesim";

const checkoutSchema = z.object({
  planId: z.string().regex(/^[PR]\d+$/),
  destination: z.string().min(1).max(100),
  acceptTerms: z.boolean().default(false),
});

/** Starts checkout for one eSIM: creates the order and returns the Stripe Checkout URL. */
export const POST = route(async (req) => {
  const user = await requireUser();
  const limit = checkoutLimiter.hit(getClientMeta(req).ipAddress ?? user.id);
  if (!limit.allowed) throw new TooManyRequestsError(undefined, limit.retryAfterSeconds);

  const input = await parseBody(req, checkoutSchema);
  const { entries } = await getCatalogue();
  const entry = findEntry(input.destination, entries);
  // The plan must be one this destination actually sells.
  const plans = entry ? await getMegaEsimPlans(entry) : null;
  if (!entry || !plans?.some((plan) => plan.id === input.planId)) throw new NotFoundError("Plan");

  // Locally, send the customer back to this dev server rather than the live site.
  const origin = process.env.NODE_ENV === "production" ? SITE_URL : req.nextUrl.origin;
  return created(await checkoutService.startCheckout(user, { entry, planId: input.planId, acceptTerms: input.acceptTerms }, origin));
});
