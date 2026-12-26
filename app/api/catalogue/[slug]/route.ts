import { z } from "zod";
import { findEntry } from "@/lib/catalogue";
import { catalogueLimiter } from "@/server/container";
import { AppError, NotFoundError, TooManyRequestsError } from "@/server/core/errors";
import { ok, parseParams, route } from "@/server/core/http";
import { getClientMeta } from "@/server/modules/auth/auth.cookie";
import { getCatalogue, getPlans } from "@/server/modules/catalogue/catalogue";
import { publicEntry, publicPlan } from "@/server/modules/catalogue/public";

const params = z.object({ slug: z.string().min(1).max(100) });

/** One destination with its countries, networks and plans. Buy a plan with POST /api/checkout/. */
export const GET = route<RouteContext<"/api/catalogue/[slug]">>(async (req, ctx) => {
  const limit = catalogueLimiter.hit(getClientMeta(req).ipAddress ?? "unknown");
  if (!limit.allowed) throw new TooManyRequestsError(undefined, limit.retryAfterSeconds);
  const { slug } = await parseParams(ctx.params, params);
  const { entries, unavailable } = await getCatalogue();
  if (unavailable) throw new AppError(503, "CATALOGUE_UNAVAILABLE", "The catalogue isn’t available right now");
  const entry = findEntry(slug, entries);
  if (!entry) throw new NotFoundError("Destination");
  const plans = await getPlans(entry);
  return ok({
    ...publicEntry(entry),
    coverage: entry.coverage?.map(({ code, name, networks }) => ({ code, name, networks })) ?? [],
    plans: (plans ?? []).map(publicPlan),
  });
});
