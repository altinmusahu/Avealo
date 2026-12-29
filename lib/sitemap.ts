/**
 * The XML sitemaps: an index at /sitemap.xml, and one file per content
 * category and language (/sitemap-countries-de.xml). Everything follows from
 * the language list, the destinations on sale and PAGES below; there is no
 * list of URLs to maintain.
 *
 * The language versions of a page are connected by the hreflang links in its
 * head (languageAlternates in lib/seo.ts) and deliberately not here as well:
 * two copies can contradict each other, and xhtml:link tags make browsers show
 * a sitemap as unformatted text.
 */
import type { CatalogueEntry, PlanKind } from "./catalogue";
import { LOCALE_META, LOCALES } from "./i18n/config";
import { localizePath } from "./i18n/paths";
import { LEGAL_UPDATED } from "./legal-dates";
import { ROUTES, esimPath } from "./routes";
import { SEO_PAGES, type PageSeo, type SeoPageKey } from "./seo";
import { SITE_URL } from "./site";

/** Fixed pages. tests/sitemap.test.ts fails when a public page is missing here. */
export const PAGES: readonly SeoPageKey[] = ["home", "destinations", "countries", "regions", "guide", "devices", "faq", "contact", "terms", "privacy"];

/** The sitemap file each kind of destination belongs in. */
const CATEGORY_OF_KIND = { country: "countries", super: "regions", global: "global" } as const satisfies Record<PlanKind, string>;

/** The protocol's limits for one file: 50,000 URLs and 50 MB. */
const MAX_URLS = 50_000;
const MAX_BYTES = 50_000_000;

type DatedDestination = { entry: Pick<CatalogueEntry, "slug" | "kind">; updatedAt: Date };
type DatedPath = { path: string; updatedAt?: Date };
type SitemapUrl = { loc: string; updatedAt?: Date };
/** `name` is the part of the file name after "sitemap-", without ".xml": "countries-de". */
export type SitemapFile = { name: string; urls: SitemapUrl[] };

function latest(items: { updatedAt?: Date }[]): Date | undefined {
  const times = items.flatMap(({ updatedAt }) => (updatedAt ? [updatedAt.getTime()] : []));
  return times.length ? new Date(Math.max(...times)) : undefined;
}

/**
 * The indexable fixed pages. Only those with a true date get one: pages that
 * list destinations change with them, and the legal pages say when they changed.
 */
function fixedPages(destinations: DatedDestination[]): DatedPath[] {
  const ofKind = (kind: PlanKind) => destinations.filter(({ entry }) => entry.kind === kind);
  const dates: Partial<Record<SeoPageKey, Date>> = {
    home: latest(destinations),
    destinations: latest(destinations),
    countries: latest(ofKind("country")),
    regions: latest(ofKind("super")),
    ...LEGAL_UPDATED,
  };
  return PAGES.filter((key) => {
    // An empty directory is noindex (directoryMetadata).
    if (key === "countries") return ofKind("country").length > 0;
    if (key === "regions") return ofKind("super").length > 0;
    return (SEO_PAGES[key] as Pick<PageSeo, "index">).index !== false;
  }).map((key) => ({ path: ROUTES[key], updatedAt: dates[key] }));
}

/** Every sitemap file that has something in it. */
export function buildSitemaps(destinations: DatedDestination[], limits = { urls: MAX_URLS, bytes: MAX_BYTES }): SitemapFile[] {
  const categories: Record<string, DatedPath[]> = { pages: fixedPages(destinations), countries: [], regions: [], global: [] };
  for (const { entry, updatedAt } of destinations) {
    categories[CATEGORY_OF_KIND[entry.kind]].push({ path: esimPath(entry.slug), updatedAt });
  }
  return LOCALES.flatMap((locale) =>
    Object.entries(categories).flatMap(([category, paths]) => {
      const urls = paths.map(({ path, updatedAt }) => ({ loc: SITE_URL + localizePath(path, locale), updatedAt }));
      return split(urls, limits).map((part, index) => ({
        name: `${category}-${LOCALE_META[locale].hreflang}${index === 0 ? "" : `-${index + 1}`}`,
        urls: part,
      }));
    }),
  );
}

/** As few files as the limits allow; none when there are no URLs. */
function split(urls: SitemapUrl[], limits: { urls: number; bytes: number }): SitemapUrl[][] {
  const parts: SitemapUrl[][] = [];
  let bytes = 0;
  for (const url of urls) {
    const size = Buffer.byteLength(urlXml(url)) + 1;
    const part = parts.at(-1);
    if (part && part.length < limits.urls && bytes + size <= limits.bytes) {
      part.push(url);
      bytes += size;
    } else {
      parts.push([url]);
      bytes = Buffer.byteLength(urlsetXml([])) + size;
    }
  }
  return parts;
}

const HEADER = '<?xml version="1.0" encoding="UTF-8"?>';
const NAMESPACE = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const contents = (loc: string, updatedAt?: Date) =>
  `<loc>${escapeXml(loc)}</loc>${updatedAt ? `<lastmod>${updatedAt.toISOString()}</lastmod>` : ""}`;

const urlXml = ({ loc, updatedAt }: SitemapUrl) => `<url>${contents(loc, updatedAt)}</url>`;

export const urlsetXml = (urls: SitemapUrl[]) => [HEADER, `<urlset ${NAMESPACE}>`, ...urls.map(urlXml), "</urlset>", ""].join("\n");

export const indexXml = (files: SitemapFile[]) =>
  [
    HEADER,
    `<sitemapindex ${NAMESPACE}>`,
    ...files.map(({ name, urls }) => `<sitemap>${contents(`${SITE_URL}/sitemap-${name}.xml`, latest(urls))}</sitemap>`),
    "</sitemapindex>",
    "",
  ].join("\n");
