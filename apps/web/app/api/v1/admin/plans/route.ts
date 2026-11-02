import { adminPlansQuerySchema, createPlanBodySchema } from "@route66/shared";
import { services } from "@/lib/services";
import { created, ok, withRoute } from "@/lib/with-route";

export const GET = withRoute({ auth: "admin", query: adminPlansQuerySchema }, async ({ query }) =>
  ok(
    await services().catalogue.listPlans({
      countryId: query.countryId,
      active: query.active === undefined ? undefined : query.active === "true",
    }),
  ),
);

export const POST = withRoute({ auth: "admin", body: createPlanBodySchema }, async ({ body }) =>
  created(await services().catalogue.createPlan(body)),
);
