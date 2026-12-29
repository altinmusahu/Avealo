import { indexXml } from "@/lib/sitemap";
import { sitemapResponse } from "@/server/sitemap-response";

/** The sitemap index, which lists every sitemap file. robots.txt points here. */
export const GET = () => sitemapResponse(indexXml);
