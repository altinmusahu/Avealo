import { db } from "@/lib/db";
import { adminOrdersService } from "@/server/container";
import { created, parseBody } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { createOrderSchema } from "@/server/modules/admin/admin.schema";
import { audit } from "@/server/modules/admin/audit";

/** Creates a complimentary order (source ADMIN, no charge). */
export const POST = adminRoute(async (req, _ctx, admin) => {
  const input = await parseBody(req, createOrderSchema);
  const order = await adminOrdersService.createComplimentary(input);
  await audit(db, admin, "order.create", { type: "order", id: order.id }, input);
  return created(order);
});
