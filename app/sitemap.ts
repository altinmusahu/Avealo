import type { MetadataRoute } from "next";
import { CATALOGUE } from "@/lib/catalogue";
import { ROUTES, esimPath, type RouteKey } from "@/lib/routes";
import { absoluteUrl } from "@/lib/schema";

type Entry = MetadataRoute.Sitemap[number];

/**
 * Public, indexable pages that exist. Add a key here when its page is built;
 * account, auth and API routes never belong in the sitemap.
 */
const PAGES: { key: RouteKey; priority: number; changeFrequency: Entry["changeFrequency"] }[] = [
  { key: "home", priority: 1, changeFrequency: "weekly" },
  { key: "destinations", priority: 0.9, changeFrequency: "daily" },
  { key: "devices", priority: 0.6, changeFrequency: "monthly" },
  { key: "faq", priority: 0.6, changeFrequency: "monthly" },
  { key: "contact", priority: 0.5, changeFrequency: "yearly" },
  { key: "terms", priority: 0.3, changeFrequency: "yearly" },
  { key: "privacy", priority: 0.3, changeFrequency: "yearly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...PAGES.map(({ key, priority, changeFrequency }) => ({
      url: absoluteUrl(ROUTES[key]),
      changeFrequency,
      priority,
    })),
    // Every destination page, /esim/{slug}/. Countries rank above multi-country plans.
    ...CATALOGUE.map((entry) => ({
      url: absoluteUrl(esimPath(entry.slug)),
      changeFrequency: "weekly" as const,
      priority: entry.kind === "country" ? 0.8 : 0.7,
    })),
  ];
}
