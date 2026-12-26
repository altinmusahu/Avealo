import "server-only";
import type { NextRequest } from "next/server";
import { isAdminHost } from "@/lib/admin-host";
import { AppError, ForbiddenError, NotFoundError } from "@/server/core/errors";
import { route } from "@/server/core/http";
import { requireAdmin } from "@/server/modules/auth/auth.guard";
import { KeepgoDisabledError, KeepgoError } from "@/server/modules/keepgo/errors";
import type { PublicUser } from "@/server/modules/users/user.types";

type AdminHandler<Ctx> = (req: NextRequest, ctx: Ctx, admin: PublicUser) => Promise<Response>;

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Wraps every /api/admin route. On top of `route()` (error envelope and
 * same-origin check) it:
 *   1. answers 404 unless the request came in on the admin host;
 *   2. requires a valid session whose user is a verified ADMIN;
 *   3. requires an Origin header on writes — the panel is browser-only, so
 *      header-less "non-browser" writes have no legitimate source here;
 *   4. logs every write with the acting admin, as a minimal audit trail.
 */
export function adminRoute<Ctx>(handler: AdminHandler<Ctx>) {
  return route<Ctx>(async (req, ctx) => {
    if (!isAdminHost(req.headers.get("host"))) throw new NotFoundError();
    const isWrite = !SAFE_METHODS.has(req.method);
    if (isWrite && !req.headers.get("origin")) throw new ForbiddenError("Cross-origin request rejected");

    const admin = await requireAdmin();
    if (isWrite) console.info(`[admin] ${admin.email} ${req.method} ${req.nextUrl.pathname}`);
    return handler(req, ctx, admin).catch((error) => {
      // Admins see what Keepgo said; customers' routes answer with a general message instead.
      if (error instanceof KeepgoError || error instanceof KeepgoDisabledError) throw new AppError(502, "KEEPGO_ERROR", error.message);
      throw error;
    });
  });
}
