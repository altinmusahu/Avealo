import { idParamsSchema, updateRegionBodySchema } from "@route66/shared";
import { services } from "@/lib/services";
import { noContent, ok, withRoute } from "@/lib/with-route";

export const PATCH = withRoute(
  { auth: "admin", params: idParamsSchema, body: updateRegionBodySchema },
  async ({ params, body }) => ok(await services().catalogue.updateRegion(params.id, body)),
);

export const DELETE = withRoute({ auth: "admin", params: idParamsSchema }, async ({ params }) => {
  await services().catalogue.deleteRegion(params.id);
  return noContent();
});
