import { idParamsSchema } from "@route66/shared";
import { services } from "@/lib/services";
import { ok, withRoute } from "@/lib/with-route";

export const GET = withRoute({ auth: "user", params: idParamsSchema }, async ({ user, params }) =>
  ok(await services().user.getOrder(user.id, params.id)),
);
