import { adminOrdersService, checkoutService } from "@/server/container";
import { ok, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams } from "@/server/modules/admin/admin.schema";

export const POST = adminRoute<RouteContext<"/api/admin/orders/[id]/retry">>(async (_req, ctx) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  const result = await adminOrdersService.retryFulfilment(id);
  // Order the eSIMs again right away (same partner_ref per item, so never twice).
  await checkoutService.fulfil(id);
  return ok(result);
});
