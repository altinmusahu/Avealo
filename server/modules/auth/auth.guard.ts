import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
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
  if (user.role !== UserRole.ADMIN) throw new ForbiddenError();
  return user;
}

/**
 * For pages under /account: redirects instead of throwing. Call it in each
 * page, not a layout — Next renders layouts and pages in parallel, so a
 * layout check alone doesn't stop the page from running.
 */
export async function requireAccountUser(path = "/account") {
  const session = await getCurrentSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (!session.user.emailVerified) redirect("/verify-email");
  return session.user;
}
