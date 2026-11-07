/**
 * The session cookie's name. Lives outside `auth.cookie.ts` (server-only) so
 * `proxy.ts` can check for it without pulling in request-scoped APIs.
 *
 * `__Host-` makes the browser refuse the cookie unless it is Secure, host-only
 * and Path=/ — it needs HTTPS, so plain http://localhost uses the bare name.
 * Host-only also means a session from avealo.com is never sent to the admin
 * host (and vice versa): staff sign in to the admin panel separately.
 */
export const SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-avealo.session" : "avealo.session";
