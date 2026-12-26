import { db } from "@/lib/db";
import { adminEsimsService } from "@/server/container";
import { ok, parseBody, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams, supplierRefundSchema } from "@/server/modules/admin/admin.schema";
import { audit } from "@/server/modules/admin/audit";

/** Records how Keepgo decided about a refund we asked for. */
export const PATCH = adminRoute<RouteContext<"/api/admin/supplier-refunds/[id]">>(async (req, ctx, admin) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  const input = await parseBody(req, supplierRefundSchema);
  await audit(db, admin, "supplier-refund.update", { type: "supplier-refund", id }, input);
  return ok(await adminEsimsService.updateSupplierRefund(id, input));
});
