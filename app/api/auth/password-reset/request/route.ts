import { requestLocale } from "@/lib/i18n/request";
import { passwordResetLimiter, passwordResetService } from "@/server/container";
import { TooManyRequestsError } from "@/server/core/errors";
import { ok, parseBody, route } from "@/server/core/http";
import { getClientMeta } from "@/server/modules/auth/auth.cookie";
import { forgotPasswordSchema } from "@/server/modules/auth/auth.schema";
import { SITE_URL } from "@/lib/site";

/**
 * Customer "forgot password": emails a reset link to the main site.
 * Answers 400 when no account uses the email.
 */
export const POST = route(async (req) => {
  const limit = passwordResetLimiter.hit(getClientMeta(req).ipAddress ?? "unknown");
  if (!limit.allowed) {
    throw new TooManyRequestsError("Too many reset requests, try again later", limit.retryAfterSeconds);
  }
  const { email } = await parseBody(req, forgotPasswordSchema);
  await passwordResetService.requestForCustomer(email, SITE_URL, requestLocale(req));
  return ok({ sent: true });
});
