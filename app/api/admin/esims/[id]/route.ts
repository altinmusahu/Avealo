import { db } from "@/lib/db";
import { adminEsimsService } from "@/server/container";
import { ok, parseBody, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams, esimActionSchema } from "@/server/modules/admin/admin.schema";
import { audit } from "@/server/modules/admin/audit";

/** Refreshes, blocks or restores an eSIM at Keepgo, or asks Keepgo to refund it. */
export const POST = adminRoute<RouteContext<"/api/admin/esims/[id]">>(async (req, ctx, admin) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  const { action, ...details } = await parseBody(req, esimActionSchema);
  if (action !== "refresh") await audit(db, admin, `esim.${action}`, { type: "esim", id }, details);
  return ok(await adminEsimsService.act(id, { action, ...details } as Parameters<typeof adminEsimsService.act>[1]));
});
