import { createHash } from "node:crypto";

export const openApiHeaders = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

const initializeSwagger = `SwaggerUIBundle({
  url: document.getElementById("openapi-spec").href,
  dom_id: "#swagger-ui",
  deepLinking: true,
  docExpansion: "list",
  filter: true,
  validatorUrl: null,
  withCredentials: true,
});`;
const scriptHash = createHash("sha256").update(initializeSwagger).digest("base64");
const swaggerPolicy = [
  "default-src 'none'",
  `script-src 'self' 'sha256-${scriptHash}'`,
  "style-src 'self' 'unsafe-inline'",
  "connect-src 'self'",
  "img-src 'self' data: blob:",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

export function swaggerPage(scope: "customer" | "admin") {
  const admin = scope === "admin";
  const specPath = admin ? "/api/admin/openapi/" : "/api/openapi/";

  return new Response(
    `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    ${admin ? `<meta http-equiv="Content-Security-Policy" content="${swaggerPolicy}">` : ""}
    <title>Avealo API docs</title>
    <link rel="stylesheet" href="./swagger-ui.css">
  </head>
  <body>
    <nav class="swagger-ui" aria-label="API documentation">
      <div class="wrapper">
        <p><a id="openapi-spec" href="${specPath}" download="avealo-openapi.json">Download OpenAPI JSON</a></p>
      </div>
    </nav>
    <main id="swagger-ui"></main>
    <noscript>Enable JavaScript to use Swagger UI.</noscript>
    <script src="./swagger-ui-bundle.js"></script>
    <script>${initializeSwagger}</script>
  </body>
</html>`,
    {
      headers: {
        ...openApiHeaders,
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": `${swaggerPolicy}; frame-ancestors 'none'`,
      },
    },
  );
}
