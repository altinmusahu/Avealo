/**
 * The admin panel is only served on its own hostname (adminpanel.avealo.com).
 * `proxy.ts` maps that host onto the internal `app/admin` tree and hides the
 * tree everywhere else; pages and API routes re-check the host themselves.
 *
 * Override with ADMIN_HOSTS (comma-separated hostnames, no scheme or port).
 * The default includes adminpanel.localhost so `next dev` works out of the box
 * at http://adminpanel.localhost:3000.
 */
const ADMIN_HOSTS = new Set(
  (process.env.ADMIN_HOSTS || "adminpanel.avealo.com,adminpanel.localhost")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean),
);

/**
 * True when a Host header names the admin panel. Only the Host header is
 * trusted — never X-Forwarded-Host, which any client can set.
 */
export function isAdminHost(hostHeader: string | null | undefined) {
  if (!hostHeader) return false;
  const hostname = hostHeader.trim().toLowerCase().replace(/:\d+$/, "");
  return ADMIN_HOSTS.has(hostname);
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
