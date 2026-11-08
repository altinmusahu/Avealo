import { passwordResetLimiter, passwordResetService } from "@/server/container";
import { TooManyRequestsError, NotFoundError } from "@/server/core/errors";
import { ok, parseBody, route } from "@/server/core/http";
import { getClientMeta } from "@/server/modules/auth/auth.cookie";
import { forgotPasswordSchema } from "@/server/modules/auth/auth.schema";
import { adminOrigin, isAdminHost } from "@/lib/admin-host";

/**
 * Staff "forgot password" on the admin host: only admin accounts get a link, and it points back to the admin host.
 * Always answers the same way, whether or not the email has an account.
 */
export const POST = route(async (req) => {
  if (!isAdminHost(req.headers.get("host"))) throw new NotFoundError();
  const limit = passwordResetLimiter.hit(getClientMeta(req).ipAddress ?? "unknown");
  if (!limit.allowed) {
    throw new TooManyRequestsError("Too many reset requests, try again later", limit.retryAfterSeconds);
  }
  const { email } = await parseBody(req, forgotPasswordSchema);
  await passwordResetService.requestForAdmin(email, adminOrigin(req.headers));
  return ok({ sent: true });
});
