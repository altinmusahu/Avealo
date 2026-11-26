import type { MetadataRoute } from "next";
import { ROUTES, esimPath } from "@/lib/routes";
import { absoluteUrl } from "@/lib/schema";
import { PAGE_SEO, type PageSeo, type SeoPageKey } from "@/lib/seo";
import { SITE_INDEXABLE } from "@/lib/site";
import { getCatalogue } from "@/server/modules/catalogue/megaesim";

/** Public routes with their own page. Destination detail routes come from the catalogue. */
const PAGES: readonly SeoPageKey[] = ["home", "destinations", "countries", "regions", "guide", "devices", "faq", "contact", "terms", "privacy"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { entries } = await getCatalogue();
  const pages = PAGES.filter((key) => {
    if (key === "countries" || key === "regions") {
      return SITE_INDEXABLE && entries.some((entry) => entry.providerSlug && entry.kind === (key === "countries" ? "country" : "super"));
    }
    if (key === "guide") return SITE_INDEXABLE;
    const seo: PageSeo = PAGE_SEO[key];
    return seo.index !== false;
  });
  return [
    ...pages.map((key) => ({ url: absoluteUrl(ROUTES[key]) })),
    ...entries.map((entry) => ({
      url: absoluteUrl(esimPath(entry.slug)),
    })),
  ];
}
