import { isLocale, LOCALE_COOKIE, type Locale } from "./config";

/**
 * The visitor's language in a Route Handler, where the [lang] segment isn't
 * available: the cookie proxy.ts and the language menu set. Null when there is
 * none, which is every request from the mobile app and the admin panel's host.
 */
export function requestLocale(req: Request): Locale | null {
  const cookie = req.headers.get("cookie") ?? "";
  const value = cookie.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]*)`))?.[1];
  return isLocale(value) ? value : null;
}
