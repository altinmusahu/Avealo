import { AppError } from "@/server/core/errors";
import { ok, parseBody, route } from "@/server/core/http";
import { googleAppStartSchema, googleConfig } from "@/server/modules/auth/google";

/**
 * Mobile app Google sign-in, step one: returns the URL the app opens in an
 * auth browser session. The browser flow ends by redirecting to `returnUrl`
 * with a one-time code, which the app trades at ./exchange/.
 */
export const POST = route(async (req) => {
  const input = await parseBody(req, googleAppStartSchema);
  const config = googleConfig();
  if (!config) throw new AppError(503, "SERVICE_UNAVAILABLE", "Google sign-in is unavailable");

  const url = new URL("/api/auth/google/", config.origin);
  url.search = new URLSearchParams({ client: "app", ...input }).toString();
  return ok({ url: url.toString() }, { headers: { "Cache-Control": "no-store" } });
});
