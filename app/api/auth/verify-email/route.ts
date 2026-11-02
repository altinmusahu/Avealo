import { emailVerificationService } from "@/server/container";
import { ok, parseBody, route } from "@/server/core/http";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { verifyEmailSchema } from "@/server/modules/auth/auth.schema";

export const POST = route(async (req) => {
  const user = await requireUser();
  const { code } = await parseBody(req, verifyEmailSchema);
  return ok(await emailVerificationService.verify(user, code));
});
