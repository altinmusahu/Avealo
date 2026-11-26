/**
 * SEO building blocks: the editable title / description for each page, and
 * the helper every page uses to turn them into Next.js metadata (canonical,
 * robots, Open Graph, Twitter) in a consistent way.
 */
import type { Metadata } from "next";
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
 * Edit titles and descriptions here. Keys match ROUTES. The home page title is
 * used as-is (no " · Avealo" suffix) because it already leads with the brand.
 */
export const PAGE_SEO = {
  home: {
    title: "Avealo — Travel eSIM data plans",
    description:
      "Find a travel eSIM data plan for your destination. Choose from country, regional and global plans and install your eSIM before travelling.",
  },
  howItWorks: {
    title: "How a travel eSIM works",
    description:
      "Pick a destination, scan a QR code at home and switch on when you land. Here’s exactly how an Avealo travel eSIM works, step by step.",
  },
  about: {
    title: "About us",
    description:
      "Avealo makes travel data simple: digital eSIMs you install before you fly, with fair prices and real people behind support.",
  },
  contact: {
    title: "Contact us",
    description:
      "Questions before you buy, trouble installing, or a refund request? Talk to the Avealo team. We reply within 2–3 hours.",
  },
  faq: {
    title: "eSIM FAQ — answers to common questions",
    description:
      "Answers about buying, installing, using and topping up your Avealo travel eSIM, from keeping your number to hotspot and refunds.",
  },
  devices: {
    title: "eSIM compatible phones & devices",
    description:
      "Check whether your iPhone, Samsung, Google Pixel or other phone supports eSIM in five seconds, and see the full list of compatible devices.",
  },
  installation: {
    title: "How to install an eSIM on iPhone & Android",
    description:
      "Step-by-step guide to installing and activating your travel eSIM on iPhone and Android, by QR code or manual code, plus fixes for common issues.",
  },
  destinations: {
    title: "Travel eSIM Plans for Countries & Regions | Avealo",
    description: "Explore travel eSIM data plans for individual countries, regions and worldwide trips. Compare available options and choose the coverage that fits your journey.",
  },
  countries: {
    title: "Country eSIM Plans for International Travel | Avealo",
    description: "Browse eSIM data plans by country. Find your destination, compare available data allowances and trip durations, and get ready to connect abroad.",
  },
  regions: {
    title: "Regional eSIM Plans for Multi-Country Travel | Avealo",
    description: "Planning to visit multiple countries? Explore regional travel eSIM plans and check coverage, data allowances and validity before choosing a plan.",
  },
  guide: {
    title: "Travel eSIM guide",
    description: "Plan your travel data, check phone compatibility and follow Avealo’s installation and arrival checklist for your next trip.",
  },
  terms: {
    title: "Terms & conditions",
    description: "The terms that apply when you buy and use an Avealo travel eSIM.",
    index: false, // The page still contains draft legal details.
  },
  privacy: {
    title: "Privacy policy",
    description: "How Avealo collects, uses and protects your personal data.",
    index: false, // The page still contains draft legal details.
  },
  refund: {
    title: "Refund policy",
    description: "When and how you can get a refund for an Avealo travel eSIM.",
  },
  cookies: {
    title: "Cookie policy",
    description: "Which cookies Avealo uses, why, and how to control them.",
  },
} satisfies Partial<Record<RouteKey, PageSeo>>;

export type SeoPageKey = keyof typeof PAGE_SEO;

/**
 * Metadata for any public page. `path` is the canonical path (from ROUTES or
 * esimPath); Next resolves it against metadataBase into an absolute URL.
 */
export function buildMetadata({
  title,
  description,
  path,
  index = true,
  absoluteTitle = false,
}: PageSeo & { path: string; absoluteTitle?: boolean }): Metadata {
  const indexable = index && SITE_INDEXABLE;
  const fullTitle = absoluteTitle ? title : TITLE_TEMPLATE.replace("%s", title);

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    robots: {
      index: indexable,
      follow: true,
      googleBot: { index: indexable, follow: true, "max-image-preview": "large", "max-snippet": -1 },
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "en_GB",
      url: path,
      title: fullTitle,
      description,
    },
    twitter: { card: "summary_large_image", title: fullTitle, description },
  };
}

/** Metadata for one of the fixed pages in PAGE_SEO. */
export function pageMetadata(key: SeoPageKey): Metadata {
  return buildMetadata({ ...PAGE_SEO[key], path: ROUTES[key], absoluteTitle: key === "home" || PAGE_SEO[key].title.endsWith("| Avealo") });
}
