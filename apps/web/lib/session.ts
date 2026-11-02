import { getContainer } from "@route66/core";
import type { UserRole } from "@route66/shared";

export type SessionUser = {
  id: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
};

/** Resolves the signed-in user from the session cookie (web) or `Authorization: Bearer` (mobile). */
export async function getSessionUser(req: Request): Promise<SessionUser | null> {
  const session = await getContainer().auth.api.getSession({ headers: req.headers });
  if (!session) return null;
  const { user } = session;
  return {
    id: user.id,
    email: user.email,
    emailVerified: user.emailVerified,
    role: user.role === "ADMIN" ? "ADMIN" : "CUSTOMER",
  };
}
