import { idParamsSchema, updateCouponBodySchema } from "@route66/shared";
import { services } from "@/lib/services";
import { ok, withRoute } from "@/lib/with-route";

export const PATCH = withRoute(
  { auth: "admin", params: idParamsSchema, body: updateCouponBodySchema },
  async ({ params, body }) => ok(await services().coupon.update(params.id, body)),
);

/** Soft delete: coupons are deactivated because orders reference them. */
export const DELETE = withRoute({ auth: "admin", params: idParamsSchema }, async ({ params }) =>
  ok(await services().coupon.deactivate(params.id)),
);
