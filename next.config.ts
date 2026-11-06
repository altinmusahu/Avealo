import type { NextConfig } from "next";
import { RENAMED_SLUGS } from "./lib/catalogue";

const nextConfig: NextConfig = {
  reactStrictMode: true,

  // Canonical URLs end in "/" (/esim/albania/); "/esim/albania" 308-redirects to it.
  trailingSlash: true,

  // Keep every route and public asset out of search while the site is in development.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
      },
    ];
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
    ];
  },
};

export default nextConfig;
