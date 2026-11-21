import { adminRoute } from "@/server/modules/admin/admin.http";
import { openApiResponse } from "@/server/openapi/document";

export const GET = adminRoute(async (request) => openApiResponse(request));
