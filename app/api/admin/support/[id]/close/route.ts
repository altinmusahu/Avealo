import { SupportStatus } from "@/lib/generated/prisma/enums";
import { adminSupportService } from "@/server/container";
import { ok, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams } from "@/server/modules/admin/admin.schema";

export const POST = adminRoute<RouteContext<"/api/admin/support/[id]/close">>(async (_req, ctx) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  return ok(await adminSupportService.setStatus(id, SupportStatus.CLOSED));
});
