import { db } from "@/lib/db";
import { adminFulfilmentService } from "@/server/container";
import { ok, parseBody, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams, fulfilmentActionSchema } from "@/server/modules/admin/admin.schema";
import { audit } from "@/server/modules/admin/audit";

/** A decision about one supplier purchase: check again, retry, order again, attach an eSIM or give up. */
export const POST = adminRoute<RouteContext<"/api/admin/fulfilments/[id]">>(async (req, ctx, admin) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  const input = await parseBody(req, fulfilmentActionSchema);
  const before = await adminFulfilmentService.get(id);
  await audit(db, admin, `fulfilment.${input.action}`, { type: "fulfilment", id }, {
    status: before?.status ?? null,
    idempotencyKey: before?.idempotencyKey ?? null,
    keepgoRequestId: before?.keepgoRequestId ?? null,
    ...("iccid" in input && { iccid: input.iccid }),
  });
  return ok(await adminFulfilmentService.act(id, input));
});
