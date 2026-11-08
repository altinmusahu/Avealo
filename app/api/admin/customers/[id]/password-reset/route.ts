import { adminOrigin } from "@/lib/admin-host";
import { UserRole } from "@/lib/generated/prisma/enums";
import { SITE_URL } from "@/lib/site";
import { passwordResetService, userService } from "@/server/container";
import { ok, parseParams } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams } from "@/server/modules/admin/admin.schema";

/** Emails the user a reset link: to the admin panel for admins, the main site for customers. */
export const POST = adminRoute<RouteContext<"/api/admin/customers/[id]/password-reset">>(async (req, ctx) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  const user = await userService.getById(id);
  const linkBase = user.role === UserRole.ADMIN ? adminOrigin(req.headers) : SITE_URL;
  return ok(await passwordResetService.sendForUser(id, linkBase));
});
