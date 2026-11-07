import { adminOrdersService } from "@/server/container";
import { created, parseBody } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { createOrderSchema } from "@/server/modules/admin/admin.schema";

/** Creates a complimentary order (source ADMIN, no charge). */
export const POST = adminRoute(async (req) => {
  const input = await parseBody(req, createOrderSchema);
  return created(await adminOrdersService.createComplimentary(input));
});
