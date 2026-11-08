/**
 * The admin panel is only served on its own hostname (adminpanel.avealo.com).
 * `proxy.ts` maps that host onto the internal `app/admin` tree and hides the
 * tree everywhere else; pages and API routes re-check the host themselves.
 *
 * Add more with ADMIN_HOSTS or ADMIN_HOST (comma-separated; a full URL like
 * "https://avealo-admin.up.railway.app/" is fine, it's reduced to the
 * hostname). They add to the defaults: adminpanel.avealo.com, plus
 * adminpanel.localhost so `next dev` works at http://adminpanel.localhost:3000.
 */
const DEFAULT_ADMIN_HOSTS = ["adminpanel.avealo.com", "adminpanel.localhost"];

/** "https://Admin.Example.com:443/x" → "admin.example.com" */
function toHostname(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/[/?#].*$/, "")
    .replace(/:\d+$/, "");
}

const ADMIN_HOSTS = new Set(
  [...DEFAULT_ADMIN_HOSTS, ...`${process.env.ADMIN_HOSTS ?? ""},${process.env.ADMIN_HOST ?? ""}`.split(",")]
    .map(toHostname)
    .filter(Boolean),
);

/**
 * True when a Host header names the admin panel. Only the Host header is
 * trusted — never X-Forwarded-Host, which any client can set.
 */
export function isAdminHost(hostHeader: string | null | undefined) {
  if (!hostHeader) return false;
  return ADMIN_HOSTS.has(toHostname(hostHeader));
}

/** Internal path prefixes that must never be reachable on the public site. */
export function isAdminInternalPath(pathname: string) {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/api/admin" ||
    pathname.startsWith("/api/admin/")
  );
}

/**
 * "https://adminpanel.avealo.com" for links in emails, from a request already
 * known to be on an admin host (so the Host header is on the allow-list).
 */
export function adminOrigin(headers: Headers) {
  const host = headers.get("host");
  if (!isAdminHost(host)) throw new Error("adminOrigin() called off the admin host");
  const proto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const local = /localhost(:\d+)?$/i.test(host!);
  return `${proto === "http" || (local && proto !== "https") ? "http" : "https"}://${host}`;
}
