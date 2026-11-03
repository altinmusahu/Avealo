import { userService } from "@/server/container";
import { ok, parseBody, parseParams, route } from "@/server/core/http";
import { requireAdmin } from "@/server/modules/auth/auth.guard";
import { updateUserSchema, userIdParams } from "@/server/modules/users/user.schema";

export const GET = route(async (_req, ctx: RouteContext<"/api/users/[id]">) => {
  await requireAdmin();
  const { id } = await parseParams(ctx.params, userIdParams);
  return ok(await userService.getById(id));
});

export const PATCH = route(async (req, ctx: RouteContext<"/api/users/[id]">) => {
  const admin = await requireAdmin();
  const { id } = await parseParams(ctx.params, userIdParams);
  const input = await parseBody(req, updateUserSchema);
  return ok(await userService.update(admin.id, id, input));
});
