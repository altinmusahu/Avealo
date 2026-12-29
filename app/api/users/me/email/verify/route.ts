import { requestLocale } from "@/lib/i18n/request";
import { emailChangeService } from "@/server/container";
import { ok, parseBody, route } from "@/server/core/http";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { verifyEmailSchema } from "@/server/modules/auth/auth.schema";

/** Finishes an email change with the code sent to the new address. */
export const POST = route(async (req) => {
  const user = await requireUser();
  const { code } = await parseBody(req, verifyEmailSchema);
  return ok(await emailChangeService.confirm(user, code, requestLocale(req)));
});
