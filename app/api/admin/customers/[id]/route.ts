import { adminCustomersService } from "@/server/container";
import { ok, parseBody, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams, updateCustomerSchema } from "@/server/modules/admin/admin.schema";

type Ctx = RouteContext<"/api/admin/customers/[id]">;

/** Change role (signs the user out everywhere). */
export const PATCH = adminRoute<Ctx>(async (req, ctx, admin) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  const { role } = await parseBody(req, updateCustomerSchema);
  return ok(await adminCustomersService.setRole(admin.id, id, role));
});

export const DELETE = adminRoute<Ctx>(async (_req, ctx, admin) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  return ok(await adminCustomersService.remove(admin.id, id));
});
