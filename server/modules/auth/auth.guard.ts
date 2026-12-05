import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { isAdminHost } from "@/lib/admin-host";
import { localizeHref } from "@/lib/i18n/server";
import { Prisma } from "@/lib/generated/prisma/client";
import { UserRole } from "@/lib/generated/prisma/enums";
import { authService } from "@/server/container";
import { ForbiddenError, UnauthorizedError } from "@/server/core/errors";
import { readSessionToken } from "./auth.cookie";
import type { AuthSession } from "./auth.types";

/** The current request's session, or null. Deduplicated per request. */
export const getCurrentSession = cache(async (): Promise<AuthSession | null> => {
  const token = await readSessionToken();
  return token ? authService.getSession(token) : null;
});

/**
 * Like getCurrentSession, but a database outage reads as "signed out" instead
 * of an error. For pages that only personalise with the session (header,
 * contact form) and must keep working when the database is down.
 */
export async function getOptionalSession(): Promise<AuthSession | null> {
  try {
    return await getCurrentSession();
  } catch (err) {
    // Only database failures degrade. Anything else — including the error Next
    // throws to mark a route dynamic when it reads cookies — must propagate.
    if (!(err instanceof Prisma.PrismaClientKnownRequestError || err instanceof Prisma.PrismaClientInitializationError)) {
      throw err;
    }
    console.warn("Session lookup failed; continuing as signed out:", err.message.split("\n").at(-1));
    return null;
  }
}

export async function requireSession(): Promise<AuthSession> {
  const session = await getCurrentSession();
  if (!session) throw new UnauthorizedError();
  return session;
}

export async function requireUser() {
  return (await requireSession()).user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== UserRole.ADMIN || !user.emailVerified) throw new ForbiddenError();
  return user;
}

/** The request's Host header (never X-Forwarded-Host, which clients can forge). */
export async function requestHost() {
  return (await headers()).get("host");
}

/**
 * For every admin panel page. Unknown host → 404 (the panel doesn't exist on
 * the public site); no session → admin login; signed in but not an admin →
 * admin login with an error. Cached per request, so the layout and the page
 * can both call it for one database lookup.
 *
 * Paths are admin-host paths ("/orders/"), not the internal "/admin/…" ones.
 */
export const requireAdminPage = cache(async () => {
  if (!isAdminHost(await requestHost())) notFound();
  const session = await getCurrentSession();
  if (!session) redirect("/login/");
  const { user } = session;
  if (user.role !== UserRole.ADMIN || !user.emailVerified) redirect("/login/?error=forbidden");
  return user;
});

/**
 * For pages under /account: redirects instead of throwing. Call it in each
 * page, not a layout — Next renders layouts and pages in parallel, so a
 * layout check alone doesn't stop the page from running. Redirects stay in
 * the page's language; `path` is the unprefixed path to come back to.
 */
export async function requireAccountUser(path = "/account/esims/") {
  const session = await getCurrentSession();
  if (!session) redirect(await localizeHref(`/login/?next=${encodeURIComponent(path)}`));
  if (!session.user.emailVerified) redirect(await localizeHref(`/verify-email/?next=${encodeURIComponent(path)}`));
  return session.user;
}
