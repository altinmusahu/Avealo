import { authService, passwordChangeLimiter } from "@/server/container";
import { TooManyRequestsError, UnauthorizedError } from "@/server/core/errors";
import { ok, parseBody, route } from "@/server/core/http";
import { readSessionToken } from "@/server/modules/auth/auth.cookie";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { changePasswordSchema } from "@/server/modules/auth/auth.schema";

/** Changes the password (current one required) and signs out every other device. */
export const POST = route(async (req) => {
  const user = await requireUser();
  const limit = passwordChangeLimiter.hit(user.id);
  if (!limit.allowed) throw new TooManyRequestsError("Too many attempts, try again later", limit.retryAfterSeconds);
  const input = await parseBody(req, changePasswordSchema);
  const token = await readSessionToken();
  if (!token) throw new UnauthorizedError();
  return ok(await authService.changePassword(user, input, token));
});
