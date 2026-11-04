import "server-only";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import type { ClientMeta } from "./auth.types";

const isProduction = process.env.NODE_ENV === "production";

// `__Host-` makes the browser refuse the cookie unless it is Secure, host-only
// and Path=/ — it needs HTTPS, so plain http://localhost uses the bare name.
export const SESSION_COOKIE = isProduction ? "__Host-avealo.session" : "avealo.session";

/** `persistent: false` omits Expires, so the browser drops the cookie when it closes. */
export async function setSessionCookie(token: string, expiresAt: Date, persistent = true) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, // unreadable from JavaScript, so XSS can't steal it
    secure: isProduction,
    sameSite: "lax", // not sent on cross-site POST/fetch
    path: "/",
    ...(persistent && { expires: expiresAt }),
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function readSessionToken() {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

export function getClientMeta(req: NextRequest): ClientMeta {
  return {
    ipAddress: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
    userAgent: req.headers.get("user-agent"),
  };
}
