import { deviceTokenParamsSchema } from "@route66/shared";
import { services } from "@/lib/services";
import { noContent, withRoute } from "@/lib/with-route";

export const DELETE = withRoute(
  { auth: "user", params: deviceTokenParamsSchema },
  async ({ user, params }) => {
    await services().user.removeDevice(user.id, params.token);
    return noContent();
  },
);
