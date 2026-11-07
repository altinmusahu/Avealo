import "server-only";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { OrderStatus } from "@/lib/generated/prisma/enums";
import { ConflictError, NotFoundError, ValidationError } from "@/server/core/errors";
import { isUniqueViolation } from "./admin.shared";
import type { CreateCouponInput } from "./admin.schema";

export type CouponState = "ACTIVE" | "EXHAUSTED" | "EXPIRED";

export class AdminCouponsService {
  constructor(private readonly db: PrismaClient) {}

  async list() {
    const coupons = await this.db.coupon.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        code: true,
        percentOff: true,
        amountOffMinor: true,
        maxRedemptions: true,
        expiresAt: true,
        createdAt: true,
        // A redemption is an order that went through; abandoned and cancelled checkouts don't count.
        _count: {
          select: { orders: { where: { status: { notIn: [OrderStatus.PENDING, OrderStatus.CANCELLED] } } } },
        },
      },
    });
    const now = new Date();
    return coupons.map(({ _count, ...coupon }) => {
      const redeemed = _count.orders;
      const state: CouponState =
        coupon.expiresAt && coupon.expiresAt <= now
          ? "EXPIRED"
          : coupon.maxRedemptions !== null && redeemed >= coupon.maxRedemptions
            ? "EXHAUSTED"
            : "ACTIVE";
      return { ...coupon, redeemed, state };
    });
  }

  async create(input: CreateCouponInput) {
    if (input.expiresOn && new Date(`${input.expiresOn}T23:59:59.999Z`) <= new Date()) {
      throw new ValidationError("Invalid request", { fieldErrors: { expiresOn: ["Pick a date in the future"] } });
    }
    return this.db.coupon.create({
      data: {
        code: input.code,
        percentOff: input.type === "percent" ? input.value : null,
        amountOffMinor: input.type === "amount" ? input.value : null,
        maxRedemptions: input.maxRedemptions,
        // Valid through the whole chosen day (UTC).
        expiresAt: input.expiresOn ? new Date(`${input.expiresOn}T23:59:59.999Z`) : null,
      },
      select: { id: true, code: true },
    }).catch((err) => {
      if (!isUniqueViolation(err)) throw err;
      throw new ValidationError("Invalid request", { fieldErrors: { code: ["This code is already taken"] } });
    });
  }

  /** Ends a coupon now; past orders keep their discount. */
  async expire(id: string) {
    const coupon = await this.db.coupon.findUnique({ where: { id }, select: { expiresAt: true } });
    if (!coupon) throw new NotFoundError("Coupon");
    if (coupon.expiresAt && coupon.expiresAt <= new Date()) throw new ConflictError("This coupon has already ended");
    await this.db.coupon.update({ where: { id }, data: { expiresAt: new Date() } });
    return { expired: true };
  }
}
