import { adminPlansService } from "@/server/container";
import { created, parseBody } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { createPlanSchema } from "@/server/modules/admin/admin.schema";

export const POST = adminRoute(async (req) => {
  const input = await parseBody(req, createPlanSchema);
  return created(await adminPlansService.create(input));
});
