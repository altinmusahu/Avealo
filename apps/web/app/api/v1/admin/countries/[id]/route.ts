import { idParamsSchema, updateCountryBodySchema } from "@route66/shared";
import { services } from "@/lib/services";
import { ok, withRoute } from "@/lib/with-route";

export const PATCH = withRoute(
  { auth: "admin", params: idParamsSchema, body: updateCountryBodySchema },
  async ({ params, body }) => ok(await services().catalogue.updateCountry(params.id, body)),
);

/** Soft delete: the country is deactivated (plans and orders keep referencing it). */
export const DELETE = withRoute({ auth: "admin", params: idParamsSchema }, async ({ params }) =>
  ok(await services().catalogue.deactivateCountry(params.id)),
);
