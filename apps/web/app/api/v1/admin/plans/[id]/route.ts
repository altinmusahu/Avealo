import { idParamsSchema, updatePlanBodySchema } from "@route66/shared";
import { services } from "@/lib/services";
import { ok, withRoute } from "@/lib/with-route";

export const GET = withRoute({ auth: "admin", params: idParamsSchema }, async ({ params }) =>
  ok(await services().catalogue.getAdminPlan(params.id)),
);

export const PATCH = withRoute(
  { auth: "admin", params: idParamsSchema, body: updatePlanBodySchema },
  async ({ params, body }) => ok(await services().catalogue.updatePlan(params.id, body)),
);

/** Soft delete: the plan is deactivated (past order items keep referencing it). */
export const DELETE = withRoute({ auth: "admin", params: idParamsSchema }, async ({ params }) =>
  ok(await services().catalogue.deactivatePlan(params.id)),
);
