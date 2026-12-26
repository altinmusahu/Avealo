import { db } from "@/lib/db";
import { adminOrdersService } from "@/server/container";
import { ok, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams } from "@/server/modules/admin/admin.schema";
import { audit } from "@/server/modules/admin/audit";

/** Queues failed items again; the worker buys them. */
export const POST = adminRoute<RouteContext<"/api/admin/orders/[id]/retry">>(async (_req, ctx, admin) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  await audit(db, admin, "order.retry", { type: "order", id });
  return ok(await adminOrdersService.retryFulfilment(id));
});
