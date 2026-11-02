import { createCouponBodySchema } from "@route66/shared";
import { services } from "@/lib/services";
import { created, ok, withRoute } from "@/lib/with-route";

export const GET = withRoute({ auth: "admin" }, async () => ok(await services().coupon.list()));

export const POST = withRoute({ auth: "admin", body: createCouponBodySchema }, async ({ body }) =>
  created(await services().coupon.create(body)),
);
