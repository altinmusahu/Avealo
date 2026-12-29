import "server-only";
import { SITE_INDEXABLE } from "@/lib/site";
import { buildSitemaps, type SitemapFile } from "@/lib/sitemap";
import { getDatedDestinations } from "@/server/modules/catalogue/catalogue";

const text = (body: string, status: number, headers?: Record<string, string>) =>
  new Response(`${body}\n`, { status, headers: { "Content-Type": "text/plain; charset=utf-8", ...headers } });

/**
 * Answers with the sitemap XML `render` makes of the current files; null means
 * there is no such file. While the catalogue can't be read the answer is 503,
 * which makes search engines keep the copy they have and try again.
 */
export async function sitemapResponse(render: (files: SitemapFile[]) => string | null) {
  // A preview build is noindex everywhere, so nothing belongs in a sitemap.
  if (!SITE_INDEXABLE) return text("Not found", 404);
  let files: SitemapFile[];
  try {
    files = buildSitemaps(await getDatedDestinations());
  } catch (error) {
    console.error("Sitemap unavailable:", error);
    return text("Temporarily unavailable", 503, { "Retry-After": "600", "Cache-Control": "no-store" });
  }
  const xml = render(files);
  if (xml === null) return text("Not found", 404);
  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate" },
  });
}
