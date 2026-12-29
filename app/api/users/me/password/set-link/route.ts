import { requestLocale } from "@/lib/i18n/request";
import { SITE_URL } from "@/lib/site";
import { passwordResetLimiter, passwordResetService } from "@/server/container";
import { TooManyRequestsError } from "@/server/core/errors";
import { ok, route } from "@/server/core/http";
import { getClientMeta } from "@/server/modules/auth/auth.cookie";
import { requireUser } from "@/server/modules/auth/auth.guard";

/**
 * Emails a link to set a password (accounts that only use Google) or reset a
 * forgotten one. Going through the inbox means a stolen session alone can't
 * change or add a password.
 */
export const POST = route(async (req) => {
  const user = await requireUser();
  const limit = passwordResetLimiter.hit(getClientMeta(req).ipAddress ?? user.id);
  if (!limit.allowed) throw new TooManyRequestsError("Too many requests, try again later", limit.retryAfterSeconds);
  await passwordResetService.requestForCustomer(user.email, SITE_URL, requestLocale(req));
  return ok({ sent: true, email: user.email });
});
