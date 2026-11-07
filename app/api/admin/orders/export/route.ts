import { adminOrdersService } from "@/server/container";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { ordersQuery, readSearchParams } from "@/server/modules/admin/admin.schema";
import { csvResponse } from "@/server/modules/admin/admin.shared";

export const GET = adminRoute(async (req) => {
  const query = readSearchParams(ordersQuery, Object.fromEntries(req.nextUrl.searchParams));
  const date = new Date().toISOString().slice(0, 10);
  return csvResponse(`avealo-orders-${date}.csv`, await adminOrdersService.exportCsv(query));
});
