import { requireAdminPage } from "@/server/modules/auth/auth.guard";
import { swaggerPage } from "@/server/openapi/swagger";

export async function GET() {
  await requireAdminPage();
  return swaggerPage("admin");
}
