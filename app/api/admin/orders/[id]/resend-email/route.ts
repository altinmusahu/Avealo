import { adminOrdersService } from "@/server/container";
import { ok, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams } from "@/server/modules/admin/admin.schema";

export const POST = adminRoute<RouteContext<"/api/admin/orders/[id]/resend-email">>(async (_req, ctx) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  return ok(await adminOrdersService.resendEsimEmail(id));
});
