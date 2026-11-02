import { updateMeBodySchema } from "@route66/shared";
import { services } from "@/lib/services";
import { ok, withRoute } from "@/lib/with-route";

export const GET = withRoute({ auth: "user" }, async ({ user }) =>
  ok(await services().user.getMe(user.id)),
);

export const PATCH = withRoute({ auth: "user", body: updateMeBodySchema }, async ({ user, body }) =>
  ok(await services().user.updateMe(user.id, body)),
);
