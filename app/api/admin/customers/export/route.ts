import { adminCustomersService } from "@/server/container";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { customersQuery, readSearchParams } from "@/server/modules/admin/admin.schema";
import { csvResponse } from "@/server/modules/admin/admin.shared";

export const GET = adminRoute(async (req) => {
  const query = readSearchParams(customersQuery, Object.fromEntries(req.nextUrl.searchParams));
  const date = new Date().toISOString().slice(0, 10);
  return csvResponse(`avealo-customers-${date}.csv`, await adminCustomersService.exportCsv(query));
});
