import { userService } from "@/server/container";
import { ForbiddenError } from "@/server/core/errors";
import { paginated, parseQuery, route } from "@/server/core/http";
import { paginationQuery } from "@/server/core/pagination";
import { requireUser } from "@/server/modules/auth/auth.guard";
import { listOrders } from "@/server/modules/orders/account.queries";

/**
 * The signed-in customer's orders, newest first. Unpaid checkouts they walked
 * away from aren't listed. Like My eSIMs on the website, it first links any
 * orders bought signed out with the account's verified email.
 */
export const GET = route(async (req) => {
  const user = await requireUser();
  if (!user.emailVerified) throw new ForbiddenError("Verify your email to see your orders");
  const query = parseQuery(req, paginationQuery);
  await userService.claimGuestOrders(user).catch(console.error);
  return paginated(await listOrders(user.id, query));
});
