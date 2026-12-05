/**
 * SEO building blocks: which fixed pages exist and whether they may be
 * indexed, plus the helper every page uses to turn a title and description
 * into Next.js metadata (canonical, hreflang alternates, robots, Open Graph,
 * Twitter) in a consistent way.
 *
 * Titles and descriptions are translated text, so they live in the language
 * files under `seo.pages` (messages/<locale>.json), keyed like SEO_PAGES.
 */
import type { Metadata } from "next";
import { DEFAULT_LOCALE, LOCALE_META, LOCALES, type Locale } from "./i18n/config";
import { localizePath } from "./i18n/paths";
import { getLocale, getMessages } from "./i18n/server";
import { ROUTES, type RouteKey } from "./routes";
import { SITE_INDEXABLE } from "./site";

export const SITE_NAME = "Avealo";

/** Appended to every page title by the root layout ("FAQ · Avealo"). */
export const TITLE_TEMPLATE = `%s · ${SITE_NAME}`;

export type PageSeo = {
  /** Shown in search results and the browser tab; aim for ≤ 60 characters including " · Avealo". */
  title: string;
  /** Search-result snippet; aim for 120–155 characters. */
  description: string;
  /** Set false for pages that should never be indexed, even after launch. */
  index?: boolean;
};

/**
 * The fixed pages with their own title and description. Keys match ROUTES;
 * each needs `seo.pages.<key>` in every language file (enforced by
 * lib/i18n/messages.ts).
 */
export const SEO_PAGES = {
  home: {},
  howItWorks: {},
  about: {},
  contact: {},
  faq: {},
  devices: {},
  installation: {},
  destinations: {},
  countries: {},
  regions: {},
  guide: {},
  terms: { index: false }, // The page still contains draft legal details.
  privacy: { index: false }, // The page still contains draft legal details.
  refund: {},
  cookies: {},
} satisfies Partial<Record<RouteKey, Pick<PageSeo, "index">>>;

export type SeoPageKey = keyof typeof SEO_PAGES;

/** Title, description and indexing rule of a fixed page, in the current language. */
export async function pageSeo(key: SeoPageKey): Promise<PageSeo> {
  const { seo } = await getMessages();
  const index: boolean | undefined = (SEO_PAGES[key] as Pick<PageSeo, "index">).index;
  return { ...seo.pages[key], index };
}

/**
 * hreflang alternates for a page: one URL per language plus x-default (the
 * unprefixed English URL), as Google recommends.
 */
export function languageAlternates(path: string) {
  return {
    ...Object.fromEntries(LOCALES.map((locale) => [locale, localizePath(path, locale)])),
    "x-default": localizePath(path, DEFAULT_LOCALE),
  };
}

/**
 * Metadata for any public page, in the current page's language. `path` is
 * the unprefixed canonical path (from ROUTES or esimPath); the language
 * prefix is added here and Next resolves it against metadataBase.
 */
export async function buildMetadata({
  title,
  description,
  path,
  index = true,
  absoluteTitle = false,
}: PageSeo & { path: string; absoluteTitle?: boolean }): Promise<Metadata> {
  const locale: Locale = await getLocale();
  const indexable = index && SITE_INDEXABLE;
  const fullTitle = absoluteTitle ? title : TITLE_TEMPLATE.replace("%s", title);
  const url = localizePath(path, locale);

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url, languages: languageAlternates(path) },
    robots: {
      index: indexable,
      follow: true,
      googleBot: { index: indexable, follow: true, "max-image-preview": "large", "max-snippet": -1 },
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: LOCALE_META[locale].og,
      alternateLocale: LOCALES.filter((other) => other !== locale).map((other) => LOCALE_META[other].og),
      url,
      title: fullTitle,
      description,
    },
    twitter: { card: "summary_large_image", title: fullTitle, description },
  };
}

/** Metadata for one of the fixed pages in SEO_PAGES. */
export async function pageMetadata(key: SeoPageKey): Promise<Metadata> {
  const seo = await pageSeo(key);
  return buildMetadata({ ...seo, path: ROUTES[key], absoluteTitle: key === "home" || seo.title.endsWith("| Avealo") });
}
