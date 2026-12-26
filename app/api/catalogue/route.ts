import { catalogueLimiter } from "@/server/container";
import { AppError, TooManyRequestsError } from "@/server/core/errors";
import { ok, route } from "@/server/core/http";
import { getClientMeta } from "@/server/modules/auth/auth.cookie";
import { getCatalogue } from "@/server/modules/catalogue/catalogue";
import { publicEntry } from "@/server/modules/catalogue/public";

/** Every destination on sale, without its plans. */
export const GET = route(async (req) => {
  const limit = catalogueLimiter.hit(getClientMeta(req).ipAddress ?? "unknown");
  if (!limit.allowed) throw new TooManyRequestsError(undefined, limit.retryAfterSeconds);
  const { entries, unavailable } = await getCatalogue();
  if (unavailable) throw new AppError(503, "CATALOGUE_UNAVAILABLE", "The catalogue isn’t available right now");
  return ok(entries.map(publicEntry));
});
