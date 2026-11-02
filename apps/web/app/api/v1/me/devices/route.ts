import { registerDeviceBodySchema } from "@route66/shared";
import { services } from "@/lib/services";
import { created, withRoute } from "@/lib/with-route";

export const POST = withRoute(
  { auth: "user", body: registerDeviceBodySchema },
  async ({ user, body }) => created(await services().user.registerDevice(user.id, body)),
);
