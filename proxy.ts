import { NextResponse, type NextRequest } from "next/server";
import { isAdminHost, isAdminInternalPath } from "@/lib/admin-host";
import { SESSION_COOKIE } from "@/lib/session-cookie";
import { categoryPath, ROUTES } from "@/lib/routes";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, type Locale } from "@/lib/i18n/config";
import { matchAcceptLanguage } from "@/lib/i18n/negotiate";
import { isLocalizablePath, localizePath, splitLocale } from "@/lib/i18n/paths";

/**
 * Host-based routing for the admin panel, and language routing for the
 * public site (see routeLanguage).
 *
 *   adminpanel.avealo.com/orders/   →  app/admin/(panel)/orders  (rewrite)
 *   adminpanel.avealo.com/api/admin →  app/api/admin             (passthrough)
 *   avealo.com/admin/…, /api/admin  →  404
 *   avealo.com/faq/, /de/faq/       →  app/[lang]/(site)/faq     (see routeLanguage)
 *
 * This is the first gate only. The cookie check here is optimistic (presence,
 * not validity); every admin page and API route verifies the host, the
 * session and the ADMIN role against the database on its own.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const adminHost = isAdminHost(request.headers.get("host"));

  if (!adminHost) {
    // The public site must not expose the admin tree at all.
    if (isAdminInternalPath(pathname)) return notFound();
    // APIs and files have no language.
    if (!isLocalizablePath(pathname)) return NextResponse.next();

    const { locale, path } = splitLocale(pathname);
    if (path === ROUTES.destinations) {
      const types = request.nextUrl.searchParams.getAll("type");
      const type = types[0];
      if (types.length === 1 && (type === "country" || type === "super")) {
        const target = request.nextUrl.clone();
        target.pathname = localizePath(categoryPath(type), locale ?? DEFAULT_LOCALE);
        target.searchParams.delete("type");
        return NextResponse.redirect(target, 308);
      }
    }
    return routeLanguage(request, locale, path);
  }

  if (pathname === "/robots.txt") {
    return secure(
      new NextResponse("User-agent: *\nDisallow: /\n", {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      }),
    );
  }

  // Only the admin API exists on this host; the public API stays on avealo.com.
  if (pathname.startsWith("/api/")) {
    return secure(pathname.startsWith("/api/admin/") ? NextResponse.next() : notFound());
  }

  if (isStaticAsset(pathname)) return NextResponse.next();

  const isPublic = PUBLIC_ADMIN_PAGES.has(pathname.replace(/\/+$/, ""));
  if (!isPublic && !request.cookies.has(SESSION_COOKIE)) {
    const login = publicUrl(request, "/login/");
    if (pathname !== "/") login.searchParams.set("next", pathname + search);
    return secure(NextResponse.redirect(login));
  }

  return secure(NextResponse.rewrite(new URL(`/admin${pathname}${search}`, request.url)));
}

/**
 * Languages on the public site.
 *
 *   /de/esim/  →  served as is (app/[lang] with lang = "de"); remembers German
 *   /en/esim/  →  308 to /esim/ (English has one URL, without a prefix)
 *   /esim/     →  English (internal rewrite to /en/esim/), unless the visitor
 *                 chose another language (cookie) or, on a first visit, their
 *                 browser prefers one (Accept-Language): then 307 to /de/esim/
 *
 * Search engines send neither, so they always see English at the unprefixed
 * URLs and find the other languages through hreflang links and the sitemap.
 */
function routeLanguage(request: NextRequest, locale: Locale | null, path: string) {
  const url = request.nextUrl.clone();

  if (locale === DEFAULT_LOCALE) {
    url.pathname = path;
    return rememberLocale(request, NextResponse.redirect(url, 308), DEFAULT_LOCALE);
  }
  if (locale) return rememberLocale(request, NextResponse.next(), locale);

  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  const preferred = isLocale(saved) ? saved : matchAcceptLanguage(request.headers.get("accept-language")) ?? DEFAULT_LOCALE;
  if (preferred !== DEFAULT_LOCALE) {
    url.pathname = localizePath(path, preferred);
    return NextResponse.redirect(url, 307);
  }
  url.pathname = `/${DEFAULT_LOCALE}${path}`;
  return NextResponse.rewrite(url);
}

/** Saves the language being viewed, so later unprefixed links and server redirects stay in it. */
function rememberLocale(request: NextRequest, response: NextResponse, locale: Locale) {
  if (request.cookies.get(LOCALE_COOKIE)?.value !== locale) {
    response.cookies.set(LOCALE_COOKIE, locale, { path: "/", maxAge: LOCALE_COOKIE_MAX_AGE, sameSite: "lax" });
  }
  return response;
}

/**
 * An absolute URL on the host the browser actually used. `request.url` can
 * carry the server's internal address behind a reverse proxy, so redirects
 * are built from the Host header and the forwarded scheme instead.
 */
function publicUrl(request: NextRequest, path: string) {
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    request.nextUrl.protocol.replace(/:$/, "");
  return new URL(path, `${proto === "https" ? "https" : "http"}://${request.headers.get("host")}`);
}

/** Admin pages that work signed out: sign-in and the password-reset flow. */
const PUBLIC_ADMIN_PAGES = new Set(["/login", "/forgot-password", "/reset-password"]);

/** Assets the admin pages load from the shared app (bundles, logo, icons). */
function isStaticAsset(pathname: string) {
  return (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/brand/") ||
    pathname.startsWith("/images/") ||
    pathname === "/favicon.ico" ||
    pathname.startsWith("/icon") ||
    pathname.startsWith("/apple-icon")
  );
}

function notFound() {
  return new NextResponse("Not found", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

/** Admin responses: never framed, indexed, sniffed or leaked via Referer. */
function secure(response: NextResponse) {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "same-origin");
  if (process.env.NODE_ENV === "production") {
    response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  }
  return response;
}

export const config = {
  // Everything except build assets and image optimisation, which carry no data.
  matcher: ["/((?!_next/static|_next/image).*)"],
};
