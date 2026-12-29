import { requestLocale } from "@/lib/i18n/request";
import { supportService } from "@/server/container";
import { created, parseBody, route } from "@/server/core/http";
import { getClientMeta } from "@/server/modules/auth/auth.cookie";
import { getOptionalSession } from "@/server/modules/auth/auth.guard";
import { contactSchema } from "@/server/modules/support/support.schema";

export const POST = route(async (req) => {
  const input = await parseBody(req, contactSchema);
  const session = await getOptionalSession();
  await supportService.sendContactMessage(input, getClientMeta(req), session?.user, requestLocale(req));
  return created({ received: true });
});
