import { ratesLimiter } from "@/server/container";
import { TooManyRequestsError } from "@/server/core/errors";
import { ok, route } from "@/server/core/http";
import { getClientMeta } from "@/server/modules/auth/auth.cookie";
import { getRates } from "@/server/modules/currency/rates";

/** What one US dollar is worth, for showing prices in the mobile app. Customers always pay in dollars. */
export const GET = route(async (req) => {
  const limit = ratesLimiter.hit(getClientMeta(req).ipAddress ?? "unknown");
  if (!limit.allowed) throw new TooManyRequestsError(undefined, limit.retryAfterSeconds);
  return ok({ base: "USD", rates: await getRates() });
});
