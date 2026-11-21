/**
 * The public address of the site, used for absolute URLs (sitemap, robots,
 * canonical links, share previews). Override with SITE_URL if the domain changes.
 */
export const SITE_URL = (process.env.SITE_URL || "https://avealo.com").replace(/\/+$/, "");

/** Set in the production build environment when the site is ready to be indexed. */
export const SITE_INDEXABLE = process.env.SITE_INDEXABLE === "true";
