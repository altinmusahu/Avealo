import { db } from "@/lib/db";
import { adminOrdersService } from "@/server/container";
import { ok, parseBody, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams, refundSchema } from "@/server/modules/admin/admin.schema";
import { audit } from "@/server/modules/admin/audit";

export const POST = adminRoute<RouteContext<"/api/admin/orders/[id]/refund">>(async (req, ctx, admin) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  const input = await parseBody(req, refundSchema);
  await audit(db, admin, "order.refund", { type: "order", id }, input);
  return ok(await adminOrdersService.refund(id, input));
});
