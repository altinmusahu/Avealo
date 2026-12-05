/**
 * Locale prefixes in URLs. Pure string helpers, safe in proxy, server and
 * client code.
 *
 *   localizePath("/esim/", "de")      → "/de/esim/"
 *   localizePath("/de/esim/", "en")   → "/esim/"          (English has no prefix)
 *   splitLocale("/fr/faq/")           → { locale: "fr", path: "/faq/" }
 */
import { DEFAULT_LOCALE, LOCALES, type Locale } from "./config";

/**
 * Paths that are never localized: APIs, public files and generated metadata
 * routes without an extension (app/apple-icon.tsx is served at /apple-icon).
 * Anything starting with "/_" (/_next/, /__nextjs…) is framework-internal.
 */
const UNLOCALIZED_PREFIXES = ["/api/", "/images/", "/brand/", "/.well-known/", "/icon/", "/apple-icon/"];

/** True for a page path on this site ("/faq/", "/esim/?q=x"), false for APIs, files and external URLs. */
export function isLocalizablePath(href: string) {
  if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/_")) return false;
  const path = href.split(/[?#]/, 1)[0];
  if (UNLOCALIZED_PREFIXES.some((prefix) => path === prefix.slice(0, -1) || path.startsWith(prefix))) return false;
  // "/robots.txt", "/icon.svg": files, not pages.
  const last = path.slice(path.lastIndexOf("/") + 1);
  return !last.includes(".");
}

/** Separates a leading locale segment from the rest of the path. */
export function splitLocale(pathname: string): { locale: Locale | null; path: string } {
  const segment = pathname.split("/", 2)[1];
  const locale = LOCALES.find((code) => code === segment);
  if (!locale) return { locale: null, path: pathname };
  const rest = pathname.slice(locale.length + 1);
  return { locale, path: rest.startsWith("/") ? rest : `/${rest}` };
}

/**
 * The same page in another language. Accepts a path with a query string or
 * hash, and with or without an existing locale prefix. Anything that isn't a
 * page path on this site is returned unchanged.
 */
export function localizePath(href: string, locale: Locale) {
  if (!isLocalizablePath(href)) return href;
  const cut = href.search(/[?#]/);
  const pathname = cut === -1 ? href : href.slice(0, cut);
  const suffix = cut === -1 ? "" : href.slice(cut);
  const { path } = splitLocale(pathname);
  if (locale === DEFAULT_LOCALE) return path + suffix;
  return `/${locale}${path === "/" ? "/" : path}${suffix}`;
}

/** The path without its locale prefix, for comparing against ROUTES. */
export function unlocalizedPath(pathname: string) {
  return splitLocale(pathname).path;
}
