import { paginationQuerySchema } from "@route66/shared";
import { services } from "@/lib/services";
import { page, withRoute } from "@/lib/with-route";

export const GET = withRoute(
  { auth: "user", query: paginationQuerySchema },
  async ({ user, query }) => {
    const result = await services().user.listOrders(user.id, query);
    return page(result.items, result.meta);
  },
);
