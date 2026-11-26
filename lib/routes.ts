/**
 * Every public URL on the site, in one place. Links, canonicals, breadcrumbs
 * and the sitemap all read from here, so a path is only ever spelled once.
 *
 * All paths end in "/" to match `trailingSlash: true` in next.config.ts —
 * the slash form is the canonical one, and the bare form 308-redirects to it.
 */
export const ROUTES = {
  home: "/",

  // Core pages
  howItWorks: "/how-it-works/",
  about: "/about-us/",
  contact: "/contact/",
  faq: "/faq/",
  devices: "/compatible-devices/",
  installation: "/esim-installation/",

  // Destination directory; each destination lives at /esim/{slug}/ (see esimPath)
  destinations: "/esim/",
  countries: "/esim/countries/",
  regions: "/esim/regions/",
  global: "/esim/global/",
  guide: "/guide/",

  // Legal
  terms: "/terms-and-conditions/",
  privacy: "/privacy-policy/",
  refund: "/refund-policy/",
  cookies: "/cookie-policy/",

  // App (never indexed)
  account: "/account/",
  /** Where "My account" lands: the eSIMs page (there is no separate overview). */
  accountHome: "/account/esims/",
  login: "/login/",
  signUp: "/sign-up/",
} as const;

export type RouteKey = keyof typeof ROUTES;

export const categoryPath = (kind?: "country" | "super" | "global") =>
  kind === "country" ? ROUTES.countries : kind === "super" ? ROUTES.regions : kind === "global" ? ROUTES.global : ROUTES.destinations;

/**
 * A destination page: /esim/albania/, /esim/usa/, /esim/europe-plus/.
 * Countries, super plans and the global plan share this namespace, so slugs
 * must be unique across all of them (enforced in lib/catalogue.ts).
 */
export const esimPath = (slug: string) => `${ROUTES.destinations}${slug}/`;

/** "/esim/" and "/esim" compare equal; used for active-link checks. */
export const stripSlash = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);
