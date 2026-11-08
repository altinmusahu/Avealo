import { passwordResetService } from "@/server/container";
import { ok, parseBody, route } from "@/server/core/http";
import { resetPasswordSchema } from "@/server/modules/auth/auth.schema";

/** Sets the new password from an emailed link; the user is signed out everywhere. */
export const POST = route(async (req) => {
  const input = await parseBody(req, resetPasswordSchema);
  const user = await passwordResetService.reset(input);
  return ok({ email: user.email });
});
