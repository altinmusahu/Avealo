import type { MetadataRoute } from "next";
import { CATALOGUE } from "@/lib/catalogue";
import { SITE_URL } from "@/lib/site";

/**
 * Public, indexable pages only — account, auth and API routes are left out.
 * Add /privacy and /terms here once those pages exist.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const page = (
    path: string,
    priority: number,
    changeFrequency: "daily" | "weekly" | "monthly" | "yearly",
  ): MetadataRoute.Sitemap[number] => ({
    // The home page is the bare domain, matching how Next renders its canonical.
    url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  });

  return [
    page("/", 1, "weekly"),
    page("/plans", 0.9, "daily"),
    ...CATALOGUE.map((entry) => page(`/plans/${entry.slug}`, entry.kind === "country" ? 0.8 : 0.7, "weekly")),
    page("/devices", 0.6, "monthly"),
    page("/help", 0.6, "monthly"),
    page("/contact", 0.5, "yearly"),
  ];
}
