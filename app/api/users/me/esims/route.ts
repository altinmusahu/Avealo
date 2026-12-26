import { userService } from "@/server/container";
import { ForbiddenError } from "@/server/core/errors";
import { ok, route } from "@/server/core/http";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { getEsims } from "@/server/modules/orders/account.queries";

/** The signed-in customer's eSIMs, newest first, including paid ones still being prepared. */
export const GET = route(async () => {
  const user = await requireUser();
  if (!user.emailVerified) throw new ForbiddenError("Verify your email to see your eSIMs");
  await userService.claimGuestOrders(user).catch(console.error);
  return ok(await getEsims(user.id));
});
