/**
 * The public address of the site, used for absolute URLs (sitemap, robots,
 * share previews). Set SITE_URL in production, e.g. "https://avealo.com".
 */
export const SITE_URL = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
