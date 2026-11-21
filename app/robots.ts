import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * Crawlers may fetch every public page. Whether a page is *indexed* is decided
 * per page by its robots meta tag (see SITE_INDEXABLE in lib/site.ts), which
 * only works if the page can be crawled, so nothing public is blocked here.
 */
const CRAWLERS = [
  // Search engines
  "Googlebot",
  "Bingbot",
  "DuckDuckBot",
  "Applebot",
  "YandexBot",
  "Baiduspider",
  // AI / LLM crawlers
  "OAI-SearchBot",
  "GPTBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "Claude-Web",
  "AnthropicBot",
  "Google-Extended",
  "Applebot-Extended",
  "Meta-ExternalAgent",
  "Meta-ExternalFetcher",
  "CCBot",
  "YouBot",
  // SEO tools
  "AhrefsBot",
  "SemrushBot",
  "MJ12bot",
  // Everyone else
  "*",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: CRAWLERS,
      allow: "/",
      // Private and machine-only areas: nothing here belongs in search results.
      disallow: ["/account/", "/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
