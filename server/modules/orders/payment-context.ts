import "server-only";
import type { NextRequest } from "next/server";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/site";

/** What a payment page needs to know about the visitor: where to return, their language and country. */
export function paymentContext(req: NextRequest) {
  // Locally, send the customer back to this dev server rather than the live site.
  const origin = process.env.NODE_ENV === "production" ? SITE_URL : req.nextUrl.origin;
  const locale = req.cookies.get(LOCALE_COOKIE)?.value;
  // The buyer's country, when the host adds it (Vercel, Cloudflare): Paysera's direct card link needs one.
  const country = (req.headers.get("x-vercel-ip-country") ?? req.headers.get("cf-ipcountry"))?.toUpperCase() ?? null;
  return {
    origin,
    language: isLocale(locale) ? locale : "en",
    country: country && /^[A-Z]{2}$/.test(country) ? country : null,
  };
}
