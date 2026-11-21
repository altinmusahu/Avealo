import { SITE_URL } from "@/lib/site";
import { adminPaths, adminSchemas, adminTags } from "./admin";
import { customerPaths, customerTags } from "./customer";
import { document, type Paths } from "./shared";
import { openApiHeaders } from "./swagger";

function onServer(paths: Paths, url: string): Paths {
  return Object.fromEntries(Object.entries(paths).map(([path, operations]) => [
    path,
    Object.fromEntries(Object.entries(operations).map(([method, operation]) => [
      method, { ...operation, servers: [{ url }] },
    ])),
  ]));
}

export function openApiResponse(request: Request) {
  const host = request.headers.get("host") ?? "";
  const local = /^(localhost|127\.0\.0\.1|\[::1\]|adminpanel\.localhost)(:\d+)?$/i.exec(host);
  const configuredAdmin = (process.env.ADMIN_HOSTS || process.env.ADMIN_HOST || "adminpanel.avealo.com")
    .split(",")[0].trim().replace(/^https?:\/\//i, "").split("/")[0];
  const customer = local ? `http://${local[1] === "adminpanel.localhost" ? "localhost" : local[1]}${local[2] ?? ""}` : SITE_URL;
  const admin = local ? `http://adminpanel.localhost${local[2] ?? ""}` : `https://${configuredAdmin}`;
  const spec = document(
    "Avealo API",
    `Browse all Avealo operations here. To execute a request, open this document on the operation's host: [customer site](${customer}/api/docs/) or [admin panel](${admin}/api/admin/docs/). Admin operations require the permissions shown below. Mobile clients should retain the session cookie returned by sign-up or login.`,
    [...customerTags, ...adminTags],
    { ...onServer(customerPaths, customer), ...onServer(adminPaths, admin) },
    adminSchemas,
  );
  return Response.json(spec, { headers: openApiHeaders });
}
