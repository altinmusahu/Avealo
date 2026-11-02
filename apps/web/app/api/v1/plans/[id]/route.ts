import { idParamsSchema } from "@route66/shared";
import { services } from "@/lib/services";
import { ok, withRoute } from "@/lib/with-route";

export const GET = withRoute({ auth: "public", params: idParamsSchema }, async ({ params }) =>
  ok(await services().catalogue.getPlan(params.id)),
);
