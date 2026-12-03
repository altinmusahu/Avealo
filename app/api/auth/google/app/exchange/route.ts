import { authService, googleAppExchangeLimiter } from "@/server/container";
import { TooManyRequestsError } from "@/server/core/errors";
import { ok, parseBody, route } from "@/server/core/http";
import { getClientMeta, setSessionCookie } from "@/server/modules/auth/auth.cookie";
import { googleAppExchangeSchema } from "@/server/modules/auth/google";

/** Mobile app Google sign-in, step two: one-time code + PKCE verifier → 30-day session. */
export const POST = route(async (req) => {
  const meta = getClientMeta(req);
  const limit = googleAppExchangeLimiter.hit(meta.ipAddress ?? "unknown");
  if (!limit.allowed) {
    throw new TooManyRequestsError("Too many sign-in attempts, try again later", limit.retryAfterSeconds);
  }

  const input = await parseBody(req, googleAppExchangeSchema);
  const session = await authService.exchangeGoogleAppCode(input, meta);
  await setSessionCookie(session.token, session.expiresAt, session.persistent);
  return ok({ user: session.user, expiresAt: session.expiresAt });
});
