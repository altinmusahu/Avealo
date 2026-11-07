import { adminPlansService } from "@/server/container";
import { ok, parseBody, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams, updatePlanSchema } from "@/server/modules/admin/admin.schema";

/** Prices, featured flag and archiving. */
export const PATCH = adminRoute<RouteContext<"/api/admin/plans/[id]">>(async (req, ctx) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  const input = await parseBody(req, updatePlanSchema);
  return ok(await adminPlansService.update(id, input));
});
