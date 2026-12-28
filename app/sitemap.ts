import type { MetadataRoute } from "next";
import { LOCALES } from "@/lib/i18n/config";
import { localizePath } from "@/lib/i18n/paths";
import { ROUTES, esimPath } from "@/lib/routes";
import { absoluteUrl } from "@/lib/schema";
import { SEO_PAGES, type PageSeo, type SeoPageKey } from "@/lib/seo";
import { SITE_INDEXABLE } from "@/lib/site";
import { getCatalogue } from "@/server/modules/catalogue/catalogue";

/** Public routes with their own page. Destination detail routes come from the catalogue. */
const PAGES: readonly SeoPageKey[] = ["home", "destinations", "countries", "regions", "guide", "devices", "faq", "contact", "terms", "privacy"];

/**
 * One plain entry per page per language. The language versions are connected
 * by the hreflang links in each page's head (buildMetadata in lib/seo.ts), not
 * here: xhtml:link tags make browsers show the sitemap as unformatted text.
 */
function localized(path: string): MetadataRoute.Sitemap {
  return LOCALES.map((locale) => ({ url: absoluteUrl(localizePath(path, locale)) }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { entries } = await getCatalogue();
  const pages = PAGES.filter((key) => {
    if (key === "countries" || key === "regions") {
      return SITE_INDEXABLE && entries.some((entry) => entry.kind === (key === "countries" ? "country" : "super"));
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
