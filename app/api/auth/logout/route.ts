import { authService } from "@/server/container";
import { noContent, route } from "@/server/core/http";
import { clearSessionCookie, readSessionToken } from "@/server/modules/auth/auth.cookie";

export const POST = route(async () => {
  const token = await readSessionToken();
  if (token) await authService.logout(token);
  await clearSessionCookie();
  return noContent();
});
