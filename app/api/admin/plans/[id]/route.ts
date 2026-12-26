import { db } from "@/lib/db";
import { adminPlansService } from "@/server/container";
import { ok, parseBody, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams, updatePlanSchema } from "@/server/modules/admin/admin.schema";
import { audit } from "@/server/modules/admin/audit";

/** Price, markup, featured flag and archiving. */
export const PATCH = adminRoute<RouteContext<"/api/admin/plans/[id]">>(async (req, ctx, admin) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  const input = await parseBody(req, updatePlanSchema);
  await audit(db, admin, "plan.update", { type: "plan", id }, input);
  return ok(await adminPlansService.update(id, input));
});
