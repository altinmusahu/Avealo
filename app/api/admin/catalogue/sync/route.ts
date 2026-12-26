import { db } from "@/lib/db";
import { adminPlansService } from "@/server/container";
import { ok } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { audit } from "@/server/modules/admin/audit";

/** Has the worker read Keepgo's bundles and costs now instead of at the next full hour. */
export const POST = adminRoute(async (_req, _ctx, admin) => {
  await audit(db, admin, "catalogue.sync", { type: "catalogue", id: "keepgo" });
  return ok(await adminPlansService.requestSync());
});
