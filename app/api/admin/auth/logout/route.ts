import { isAdminHost } from "@/lib/admin-host";
import { authService } from "@/server/container";
import { NotFoundError } from "@/server/core/errors";
import { noContent, route } from "@/server/core/http";
import { clearSessionCookie, readSessionToken } from "@/server/modules/auth/auth.cookie";

export const POST = route(async (req) => {
  if (!isAdminHost(req.headers.get("host"))) throw new NotFoundError();
  const token = await readSessionToken();
  if (token) await authService.logout(token);
  await clearSessionCookie();
  return noContent();
});
