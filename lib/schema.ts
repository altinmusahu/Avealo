/**
 * schema.org structured data (JSON-LD) builders. Render the result with
 * <JsonLd data={…} />. Validate changes at https://validator.schema.org/ and
 * https://search.google.com/test/rich-results.
 */
import "server-only";
import { COMPANY } from "./company";
import { DEFAULT_LOCALE, LOCALE_META } from "./i18n/config";
import { localizePath } from "./i18n/paths";
import { getLocale } from "./i18n/server";
import { ROUTES } from "./routes";
import { SITE_NAME } from "./seo";
import { SITE_URL } from "./site";

type Thing = Record<string, unknown>;

/** "/faq/" → "https://avealo.com/faq/" */
export const absoluteUrl = (path: string) => (path === "/" ? `${SITE_URL}/` : `${SITE_URL}${path}`);

/** The same, in the current page's language, and that language's code. */
async function pageLanguage() {
  const locale = await getLocale();
  return {
    url: (path: string) => absoluteUrl(localizePath(path, locale)),
    inLanguage: locale === DEFAULT_LOCALE ? locale : LOCALE_META[locale].intl,
  };
}

const ORG_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;

export function organizationSchema(): Thing {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE_NAME,
    url: absoluteUrl(ROUTES.home),
    logo: `${SITE_URL}/brand/avealo-mark-lg.png`,
    email: COMPANY.email,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: COMPANY.email,
      url: absoluteUrl(ROUTES.contact),
      availableLanguage: ["English"],
    },
    // Add social profile URLs here once they exist (helps Google's knowledge panel).
    sameAs: [],
  };
}

/** Includes a SearchAction so the destination search can appear as a sitelinks search box. */
export async function websiteSchema(): Promise<Thing> {
  const { url, inLanguage } = await pageLanguage();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: SITE_NAME,
    url: absoluteUrl(ROUTES.home),
    publisher: { "@id": ORG_ID },
    inLanguage,
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${url(ROUTES.destinations)}?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

/** Each crumb needs a path; the last one is the current page. */
export async function breadcrumbSchema(items: { label: string; path: string }[]): Promise<Thing> {
  const { url } = await pageLanguage();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      item: url(item.path),
    })),
  };
}

export function faqSchema(faqs: { question: string; answer: string }[]): Thing {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

/** A generic page node, e.g. AboutPage, ContactPage, CollectionPage. */
export async function webPageSchema({
  type = "WebPage",
  name,
  description,
  path,
}: {
  type?: "WebPage" | "AboutPage" | "ContactPage" | "CollectionPage" | "FAQPage";
  name: string;
  description: string;
  path: string;
}): Promise<Thing> {
  const { url, inLanguage } = await pageLanguage();
  return {
    "@context": "https://schema.org",
    "@type": type,
    name,
    description,
    url: url(path),
    isPartOf: { "@id": WEBSITE_ID },
    publisher: { "@id": ORG_ID },
    inLanguage,
  };
}

/** The destination directory: an ordered list of links to each /esim/{slug}/ page. */
export async function itemListSchema(items: { name: string; path: string }[]): Promise<Thing> {
  const { url } = await pageLanguage();
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: url(item.path),
    })),
  };
}
