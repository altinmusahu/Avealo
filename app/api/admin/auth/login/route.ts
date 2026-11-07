import { isAdminHost } from "@/lib/admin-host";
import { adminLoginLimiter, authService } from "@/server/container";
import { NotFoundError, TooManyRequestsError } from "@/server/core/errors";
import { ok, parseBody, route } from "@/server/core/http";
import { getClientMeta, setSessionCookie } from "@/server/modules/auth/auth.cookie";
import { adminLoginSchema } from "@/server/modules/auth/auth.schema";

/** The only unauthenticated admin endpoint: admin host only, rate-limited, admins only. */
export const POST = route(async (req) => {
  if (!isAdminHost(req.headers.get("host"))) throw new NotFoundError();
  const meta = getClientMeta(req);
  const limit = adminLoginLimiter.hit(meta.ipAddress ?? "unknown");
  if (!limit.allowed) {
    throw new TooManyRequestsError("Too many sign-in attempts, try again later", limit.retryAfterSeconds);
  }

  const input = await parseBody(req, adminLoginSchema);
  const session = await authService.loginAdmin(input, meta);
  await setSessionCookie(session.token, session.expiresAt, false);
  return ok({ user: session.user, expiresAt: session.expiresAt });
});
