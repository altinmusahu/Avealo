"use client";

/**
 * Drop-in replacements for next/link and next/navigation that keep visitors
 * in their language. Write links with the plain paths from lib/routes.ts;
 * the prefix is added here:
 *
 *   <Link href={ROUTES.faq}>          → /de/faq/ on a German page
 *   <Link href="/" locale="fr">       → /fr/   (switch language)
 *   router.push(esimPath("japan"))    → /it/esim/japan/ on an Italian page
 *   usePathname()                     → "/faq/" on /de/faq/ (no prefix, so it compares with ROUTES)
 *
 * Outside the [lang] tree (the admin panel) links are left unchanged.
 */
import NextLink from "next/link";
import { usePathname as useNextPathname, useRouter as useNextRouter } from "next/navigation";
import { useMemo, type ComponentProps } from "react";
import { DEFAULT_LOCALE, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, type Locale } from "./config";
import { useOptionalLocale } from "./client";
import { localizePath, unlocalizedPath } from "./paths";

type LinkProps = ComponentProps<typeof NextLink> & {
  /** Link to this language instead of the current one (language switchers, hreflang links). */
  locale?: Locale;
};

export function Link({ href, locale, ...props }: LinkProps) {
  const current = useOptionalLocale();
  const target = locale ?? current;
  if (!target) return <NextLink href={href} {...props} />;
  const localized =
    typeof href === "string"
      ? localizePath(href, target)
      : { ...href, pathname: href.pathname ? localizePath(href.pathname, target) : href.pathname };
  return <NextLink href={localized} hrefLang={locale} {...props} />;
}

/** next/navigation's useRouter, with push/replace/prefetch localized. */
export function useRouter() {
  const router = useNextRouter();
  const locale = useOptionalLocale() ?? DEFAULT_LOCALE;
  return useMemo(
    () => ({
      ...router,
      push: (href: string, options?: Parameters<typeof router.push>[1]) => router.push(localizePath(href, locale), options),
      replace: (href: string, options?: Parameters<typeof router.replace>[1]) =>
        router.replace(localizePath(href, locale), options),
      prefetch: (href: string, options?: Parameters<typeof router.prefetch>[1]) =>
        router.prefetch(localizePath(href, locale), options),
    }),
    [router, locale],
  );
}

/** The current path without its language prefix: "/de/esim/" → "/esim/". */
export function usePathname() {
  return unlocalizedPath(useNextPathname());
}

/** Remembers a language choice so proxy.ts routes unprefixed URLs to it. */
export function saveLocaleChoice(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax`;
}

/**
 * Reloads the current page in another language, keeping the query string
 * and hash. A full load (not a client transition) so <html lang>, metadata
 * and every server-rendered string switch together.
 */
export function switchLocale(locale: Locale) {
  saveLocaleChoice(locale);
  const { pathname, search, hash } = window.location;
  window.location.assign(localizePath(pathname, locale) + search + hash);
}
