import { z } from "zod";
import { findEntry } from "@/lib/catalogue";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/site";
import { checkoutLimiter, checkoutService } from "@/server/container";
import { NotFoundError, TooManyRequestsError, UnauthorizedError } from "@/server/core/errors";
import { created, parseBody, route } from "@/server/core/http";
import { getClientMeta } from "@/server/modules/auth/auth.cookie";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";
import { getCatalogue, getMegaEsimPlans } from "@/server/modules/catalogue/megaesim";

const checkoutSchema = z.object({
  planId: z.string().regex(/^[PR]\d+$/),
  destination: z.string().min(1).max(100),
  acceptTerms: z.boolean().default(false),
  /** "card" opens Paysera's card form directly; "other" shows every way to pay. */
  method: z.enum(["card", "other"]).default("other"),
  /** Guest checkout only: where the eSIM QR code and invoice are sent. Ignored when signed in. */
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address")).optional(),
});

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

  const { entries } = await getCatalogue();
  const entry = findEntry(input.destination, entries);
  // The plan must be one this destination actually sells.
  const plans = entry ? await getMegaEsimPlans(entry) : null;
  if (!entry || !plans?.some((plan) => plan.id === input.planId)) throw new NotFoundError("Plan");

  // Locally, send the customer back to this dev server rather than the live site.
  const origin = process.env.NODE_ENV === "production" ? SITE_URL : req.nextUrl.origin;
  // Paysera's payment page in the language the customer is browsing in.
  const locale = req.cookies.get(LOCALE_COOKIE)?.value;
  const language = isLocale(locale) ? locale : "en";
  // The buyer's country, when the host adds it (Vercel, Cloudflare): Paysera's direct card link needs one.
  const country = (req.headers.get("x-vercel-ip-country") ?? req.headers.get("cf-ipcountry"))?.toUpperCase() ?? null;
  return created(
    await checkoutService.startCheckout(
      buyer,
      { entry, planId: input.planId, acceptTerms: input.acceptTerms },
      origin,
      language,
      { method: input.method, country: country && /^[A-Z]{2}$/.test(country) ? country : null },
    ),
  );
});
