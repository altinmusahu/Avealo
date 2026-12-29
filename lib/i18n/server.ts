/**
 * Language access for Server Components, generateMetadata and server
 * utilities called from them. The language comes from the [lang] route
 * segment (next/root-params), so nothing has to be passed down as props.
 *
 *   const t = await getMessages();          // t.footer.tagline
 *   const locale = await getLocale();       // "de"
 *   redirect(await localizeHref("/login/")) // "/de/login/"
 *
 * Not available in Route Handlers or Server Actions (a Next.js limitation):
 * there, take the language from the request instead (the LOCALE_COOKIE
 * cookie, or splitLocale() on the Referer's path).
 */
import { lang } from "next/root-params";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./config";
import { loadMessages } from "./messages";
import { localizePath } from "./paths";
import { units } from "./units";

/** The current page's language; the default language outside the [lang] tree (admin panel). */
export async function getLocale(): Promise<Locale> {
  const value = await lang();
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export async function getMessages(locale?: Locale) {
  return loadMessages(locale ?? (await getLocale()));
}

/** units() in the current page's language. */
export async function getUnits() {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  return units(locale, messages.units);
}

/** A site path in the current page's language. */
export async function localizeHref(path: string) {
  return localizePath(path, await getLocale());
}
