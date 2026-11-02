import { slugParamsSchema } from "@route66/shared";
import { services } from "@/lib/services";
import { ok, withRoute } from "@/lib/with-route";

export const GET = withRoute({ auth: "public", params: slugParamsSchema }, async ({ params }) =>
  ok(await services().catalogue.getDestination(params.slug), {
    headers: { "cache-control": "public, max-age=60, stale-while-revalidate=300" },
  }),
);
