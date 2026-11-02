import { createRegionBodySchema } from "@route66/shared";
import { services } from "@/lib/services";
import { created, ok, withRoute } from "@/lib/with-route";

export const GET = withRoute({ auth: "admin" }, async () =>
  ok(await services().catalogue.listRegions()),
);

export const POST = withRoute({ auth: "admin", body: createRegionBodySchema }, async ({ body }) =>
  created(await services().catalogue.createRegion(body)),
);
