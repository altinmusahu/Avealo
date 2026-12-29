import { requestLocale } from "@/lib/i18n/request";
import { emailVerificationService } from "@/server/container";
import { ok, route } from "@/server/core/http";
import { requireUser } from "@/server/modules/auth/auth.guard";

export const POST = route(async (req) => {
  const user = await requireUser();
  return ok(await emailVerificationService.sendCode(user, requestLocale(req)));
});
