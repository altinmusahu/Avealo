import type { MetadataRoute } from "next";
import { LOCALES } from "@/lib/i18n/config";
import { localizePath } from "@/lib/i18n/paths";
import { ROUTES, esimPath } from "@/lib/routes";
import { absoluteUrl } from "@/lib/schema";
import { languageAlternates, SEO_PAGES, type PageSeo, type SeoPageKey } from "@/lib/seo";
import { SITE_INDEXABLE } from "@/lib/site";
import { getCatalogue } from "@/server/modules/catalogue/megaesim";

/** Public routes with their own page. Destination detail routes come from the catalogue. */
const PAGES: readonly SeoPageKey[] = ["home", "destinations", "countries", "regions", "guide", "devices", "faq", "contact", "terms", "privacy"];

/**
 * One entry per page per language, each listing all its language versions
 * (hreflang), so search engines connect the translations of a page.
 */
function localized(path: string): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(
    Object.entries(languageAlternates(path)).map(([hreflang, href]) => [hreflang, absoluteUrl(href)]),
  );
  return LOCALES.map((locale) => ({ url: absoluteUrl(localizePath(path, locale)), alternates: { languages } }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { entries } = await getCatalogue();
  const pages = PAGES.filter((key) => {
    if (key === "countries" || key === "regions") {
      return SITE_INDEXABLE && entries.some((entry) => entry.providerSlug && entry.kind === (key === "countries" ? "country" : "super"));
    }
    if (key === "guide") return SITE_INDEXABLE;
    const seo: Pick<PageSeo, "index"> = SEO_PAGES[key];
    return seo.index !== false;
  });
  return [
    ...pages.flatMap((key) => localized(ROUTES[key])),
    ...entries.flatMap((entry) => localized(esimPath(entry.slug))),
  ];
}
