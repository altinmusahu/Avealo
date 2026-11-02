import type { Coupon } from "@route66/db";
import {
  couponRuleIssues,
  type CouponDto,
  type createCouponBodySchema,
  type updateCouponBodySchema,
  type z,
} from "@route66/shared";
import { AppError } from "../errors.ts";
import type { Repositories } from "../repositories/index.ts";

type CreateCoupon = z.output<typeof createCouponBodySchema>;
type UpdateCoupon = z.output<typeof updateCouponBodySchema>;

export function toCoupon(coupon: Coupon): CouponDto {
  return {
    id: coupon.id,
    code: coupon.code,
    percentOff: coupon.percentOff,
    amountOffMinor: coupon.amountOffMinor,
    currency: coupon.currency,
    maxRedemptions: coupon.maxRedemptions,
    timesRedeemed: coupon.timesRedeemed,
    validFrom: coupon.validFrom?.toISOString() ?? null,
    validUntil: coupon.validUntil?.toISOString() ?? null,
    isActive: coupon.isActive,
    createdAt: coupon.createdAt.toISOString(),
  };
}

export function createCouponService({ repos }: { repos: Repositories }) {
  return {
    // ── Admin (coupons are deactivated, never deleted: orders reference them) ──

    async list() {
      return (await repos.coupons.list()).map(toCoupon);
    },

    async create(body: CreateCoupon) {
      if (await repos.coupons.findByCode(body.code)) {
        throw AppError.conflict(`Coupon ${body.code} already exists`);
      }
      return toCoupon(await repos.coupons.create(body));
    },

    async update(id: string, body: UpdateCoupon) {
      const existing = await repos.coupons.findById(id);
      if (!existing) throw AppError.notFound("Coupon");
      const issues = couponRuleIssues({ ...existing, ...body });
      if (issues.length > 0) throw AppError.validation(issues.join("; "));
      return toCoupon(await repos.coupons.update(id, body));
    },

    async deactivate(id: string) {
      if (!(await repos.coupons.findById(id))) throw AppError.notFound("Coupon");
      return toCoupon(await repos.coupons.update(id, { isActive: false }));
    },
  };
}

export type CouponService = ReturnType<typeof createCouponService>;
