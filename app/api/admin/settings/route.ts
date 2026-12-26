import { db } from "@/lib/db";
import { adminPlansService } from "@/server/container";
import { ok, parseBody } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { settingsSchema } from "@/server/modules/admin/admin.schema";
import { audit } from "@/server/modules/admin/audit";

/** Markup, payment fees and alerts. Every price is recalculated. */
export const PATCH = adminRoute(async (req, _ctx, admin) => {
  const input = await parseBody(req, settingsSchema);
  await audit(db, admin, "settings.update", { type: "settings", id: "default" }, input);
  return ok(await adminPlansService.updateSettings(input));
});
