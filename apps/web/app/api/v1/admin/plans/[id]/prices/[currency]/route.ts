import { planPriceParamsSchema, setPlanPriceBodySchema } from "@route66/shared";
import { services } from "@/lib/services";
import { ok, withRoute } from "@/lib/with-route";

export const PUT = withRoute(
  { auth: "admin", params: planPriceParamsSchema, body: setPlanPriceBodySchema },
  async ({ params, body }) =>
    ok(await services().catalogue.setPlanPrice(params.id, params.currency, body.amountMinor)),
);

export const DELETE = withRoute(
  { auth: "admin", params: planPriceParamsSchema },
  async ({ params }) => ok(await services().catalogue.deletePlanPrice(params.id, params.currency)),
);
