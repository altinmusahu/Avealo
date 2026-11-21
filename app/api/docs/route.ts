import { swaggerPage } from "@/server/openapi/swagger";

export function GET() {
  return swaggerPage("customer");
}
