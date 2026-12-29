import { urlsetXml } from "@/lib/sitemap";
import { sitemapResponse } from "@/server/sitemap-response";

/** One sitemap file, served at /sitemap-{name}.xml (rewritten in next.config.ts). */
export async function GET(_request: Request, { params }: RouteContext<"/sitemaps/[name]">) {
  const { name } = await params;
  return sitemapResponse((files) => {
    const file = files.find((candidate) => candidate.name === name);
    return file ? urlsetXml(file.urls) : null;
  });
}
