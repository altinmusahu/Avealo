import type { UserRole } from "@route66/shared";

export type SessionUser = {
  id: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
};

/** Resolves the signed-in user from a cookie or bearer token. Wired to Better Auth in phase 3. */
export async function getSessionUser(_req: Request): Promise<SessionUser | null> {
  return null;
}
