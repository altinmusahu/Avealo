import type { NextConfig } from "next";
import { RENAMED_SLUGS } from "./lib/catalogue";
import { DEFAULT_LOCALE, LOCALES } from "./lib/i18n/config";
import { SITE_INDEXABLE } from "./lib/site";

/** "de|fr|it|es": the prefixed languages, for redirect patterns. */
const PREFIXED_LOCALES = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).join("|");

const nextConfig: NextConfig = {
  reactStrictMode: true,

  // Canonical URLs end in "/" (/esim/albania/); "/esim/albania" 308-redirects to it.
  trailingSlash: true,

  // Preview builds also keep public assets out of search.
  async headers() {
    if (SITE_INDEXABLE) return [];
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
      },
    ];
  },

  // /sitemap-countries-de.xml → app/sitemaps/[name]. A folder name can't be only partly dynamic.
  async rewrites() {
    return [{ source: "/sitemap-:name.xml", destination: "/sitemaps/:name" }];
  },

  async redirects() {
    return [
      // Renamed destination slugs, before the generic rules so each old URL
      // reaches its final page in one hop.
      ...Object.entries(RENAMED_SLUGS).flatMap(([from, to]) => [
        { source: `/plans/${from}`, destination: `/esim/${to}/`, permanent: true },
        { source: `/esim/${from}`, destination: `/esim/${to}/`, permanent: true },
      ]),

      // URLs from before the SEO architecture (Nov 2026).
      { source: "/plans", destination: "/esim/", permanent: true },
      { source: "/plans/:slug", destination: "/esim/:slug/", permanent: true },
      { source: "/devices", destination: "/compatible-devices/", permanent: true },
      { source: "/help", destination: "/faq/", permanent: true },
      { source: "/privacy", destination: "/privacy-policy/", permanent: true },
      { source: "/terms", destination: "/terms-and-conditions/", permanent: true },

      // The account overview was folded into My eSIMs (Nov 2026).
      { source: "/account", destination: "/account/esims/", permanent: false },
      { source: `/:lang(${PREFIXED_LOCALES})/account`, destination: "/:lang/account/esims/", permanent: false },
    ];
  },
};

export default nextConfig;
