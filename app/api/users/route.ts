import { userService } from "@/server/container";
import { paginated, parseQuery, route } from "@/server/core/http";
import { requireAdmin } from "@/server/modules/auth/auth.guard";
import { listUsersQuery } from "@/server/modules/users/user.schema";

export const GET = route(async (req) => {
  await requireAdmin();
  const query = parseQuery(req, listUsersQuery);
  return paginated(await userService.list(query));
});
