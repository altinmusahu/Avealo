import { requestLocale } from "@/lib/i18n/request";
import { authService } from "@/server/container";
import { created, parseBody, route } from "@/server/core/http";
import { getClientMeta, setSessionCookie } from "@/server/modules/auth/auth.cookie";
import { signUpSchema } from "@/server/modules/auth/auth.schema";

export const POST = route(async (req) => {
  const input = await parseBody(req, signUpSchema);
  const session = await authService.signUp(input, getClientMeta(req), requestLocale(req));
  await setSessionCookie(session.token, session.expiresAt, session.persistent);
  return created({ user: session.user, expiresAt: session.expiresAt });
});
