import { adminCustomersService } from "@/server/container";
import { ok, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams } from "@/server/modules/admin/admin.schema";

/** Signs the customer out on every device. */
export const DELETE = adminRoute<RouteContext<"/api/admin/customers/[id]/sessions">>(async (_req, ctx, admin) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  return ok(await adminCustomersService.revokeSessions(admin.id, id));
});
