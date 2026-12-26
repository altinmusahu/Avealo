import { db } from "@/lib/db";
import { adminOrdersService } from "@/server/container";
import { ok, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams } from "@/server/modules/admin/admin.schema";
import { audit } from "@/server/modules/admin/audit";

export const POST = adminRoute<RouteContext<"/api/admin/orders/[id]/cancel">>(async (_req, ctx, admin) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  await audit(db, admin, "order.cancel", { type: "order", id });
  return ok(await adminOrdersService.cancel(id));
});
