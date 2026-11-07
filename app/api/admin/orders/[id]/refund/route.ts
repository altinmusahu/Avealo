import { adminOrdersService } from "@/server/container";
import { ok, parseBody, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams, refundSchema } from "@/server/modules/admin/admin.schema";

export const POST = adminRoute<RouteContext<"/api/admin/orders/[id]/refund">>(async (req, ctx) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  const input = await parseBody(req, refundSchema);
  return ok(await adminOrdersService.refund(id, input));
});
