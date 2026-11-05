/**
 * The public address of the site, used for absolute URLs (sitemap, robots,
 * canonical links, share previews). Override with SITE_URL if the domain changes.
 */
export const SITE_URL = (process.env.SITE_URL || "https://avealo.com").replace(/\/+$/, "");
