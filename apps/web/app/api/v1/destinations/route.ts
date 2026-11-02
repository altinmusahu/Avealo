import { services } from "@/lib/services";
import { ok, withRoute } from "@/lib/with-route";

/** Countries + regions with "from" prices per currency. Cacheable: it changes only when admins edit. */
export const GET = withRoute({ auth: "public" }, async () =>
  ok(await services().catalogue.listDestinations(), {
    headers: { "cache-control": "public, max-age=60, stale-while-revalidate=300" },
  }),
);
