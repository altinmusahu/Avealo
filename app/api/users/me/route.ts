import { userService } from "@/server/container";
import { ok, parseBody, route } from "@/server/core/http";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { updateProfileSchema } from "@/server/modules/users/user.schema";

export const GET = route(async () => ok(await requireUser()));

export const PATCH = route(async (req) => {
  const user = await requireUser();
  const input = await parseBody(req, updateProfileSchema);
  return ok(await userService.updateProfile(user.id, input));
});
