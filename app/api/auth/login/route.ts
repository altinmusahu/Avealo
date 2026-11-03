import { authService } from "@/server/container";
import { ok, parseBody, route } from "@/server/core/http";
import { getClientMeta, setSessionCookie } from "@/server/modules/auth/auth.cookie";
import { loginSchema } from "@/server/modules/auth/auth.schema";

export const POST = route(async (req) => {
  const input = await parseBody(req, loginSchema);
  const session = await authService.login(input, getClientMeta(req));
  await setSessionCookie(session.token, session.expiresAt, session.persistent);
  return ok({ user: session.user, expiresAt: session.expiresAt });
});
