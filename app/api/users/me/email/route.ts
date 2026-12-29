import { requestLocale } from "@/lib/i18n/request";
import { emailChangeLimiter, emailChangeService } from "@/server/container";
import { TooManyRequestsError } from "@/server/core/errors";
import { noContent, ok, parseBody, route } from "@/server/core/http";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { changeEmailSchema } from "@/server/modules/users/user.schema";

/** The email change waiting for its code, or null. */
export const GET = route(async () => ok(await emailChangeService.getPending(await requireUser())));

/** Starts an email change: emails a code to the new address. The current address stays until it's confirmed. */
export const POST = route(async (req) => {
  const user = await requireUser();
  const limit = emailChangeLimiter.hit(user.id);
  if (!limit.allowed) throw new TooManyRequestsError(undefined, limit.retryAfterSeconds);
  const { email } = await parseBody(req, changeEmailSchema);
  return ok(await emailChangeService.request(user, email, requestLocale(req)));
});

/** Cancels a pending email change. */
export const DELETE = route(async () => {
  await emailChangeService.cancel(await requireUser());
  return noContent();
});
