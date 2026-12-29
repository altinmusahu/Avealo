import "server-only";
import type { NextRequest } from "next/server";
import { DEFAULT_LOCALE } from "@/lib/i18n/config";
import { requestLocale } from "@/lib/i18n/request";
import { SITE_URL } from "@/lib/site";

/** What a payment page needs to know about the visitor: where to return, their language and country. */
export function paymentContext(req: NextRequest) {
  // Locally, send the customer back to this dev server rather than the live site.
  const origin = process.env.NODE_ENV === "production" ? SITE_URL : req.nextUrl.origin;
  const locale = requestLocale(req);
  // The buyer's country, when the host adds it (Vercel, Cloudflare): Paysera's direct card link needs one.
  const country = (req.headers.get("x-vercel-ip-country") ?? req.headers.get("cf-ipcountry"))?.toUpperCase() ?? null;
  return {
    origin,
    language: locale ?? DEFAULT_LOCALE,
    /** Null when we don't know it (the mobile app): emails then follow the account's language. */
    locale,
    country: country && /^[A-Z]{2}$/.test(country) ? country : null,
  };
}
