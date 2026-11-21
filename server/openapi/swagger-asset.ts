import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function swaggerAsset(
  _request: Request,
  { params }: { params: Promise<{ asset: string }> },
) {
  const { asset } = await params;
  if (asset !== "swagger-ui.css" && asset !== "swagger-ui-bundle.js") {
    return new Response(null, { status: 404 });
  }

  const css = asset === "swagger-ui.css";
  const file = css
    ? await readFile(join(process.cwd(), "node_modules/swagger-ui-dist/swagger-ui.css"))
    : await readFile(join(process.cwd(), "node_modules/swagger-ui-dist/swagger-ui-bundle.js"));

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": css ? "text/css; charset=utf-8" : "text/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
