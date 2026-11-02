import { createCountryBodySchema } from "@route66/shared";
import { services } from "@/lib/services";
import { created, ok, withRoute } from "@/lib/with-route";

export const GET = withRoute({ auth: "admin" }, async () =>
  ok(await services().catalogue.listCountries()),
);

export const POST = withRoute({ auth: "admin", body: createCountryBodySchema }, async ({ body }) =>
  created(await services().catalogue.createCountry(body)),
);
