import { passwordResetService } from "@/server/container";
import { ok, parseBody, route } from "@/server/core/http";
import { isAdminHost } from "@/lib/admin-host";
import { NotFoundError } from "@/server/core/errors";
import { resetPasswordSchema } from "@/server/modules/auth/auth.schema";

/** Sets the new password from an emailed link; the user is signed out everywhere. */
export const POST = route(async (req) => {
  if (!isAdminHost(req.headers.get("host"))) throw new NotFoundError();
  const input = await parseBody(req, resetPasswordSchema);
  const user = await passwordResetService.reset(input);
  return ok({ email: user.email });
});
