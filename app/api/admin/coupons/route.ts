import { adminCouponsService } from "@/server/container";
import { created, parseBody } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { createCouponSchema } from "@/server/modules/admin/admin.schema";

export const POST = adminRoute(async (req) => {
  const input = await parseBody(req, createCouponSchema);
  return created(await adminCouponsService.create(input));
});
