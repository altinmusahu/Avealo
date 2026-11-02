import { idParamsSchema } from "@route66/shared";
import { services } from "@/lib/services";
import { ok, withRoute } from "@/lib/with-route";

/** Includes the installation data (LPA string, one-tap install links) — owner only. */
export const GET = withRoute({ auth: "user", params: idParamsSchema }, async ({ user, params }) =>
  ok(await services().user.getEsim(user.id, params.id)),
);
