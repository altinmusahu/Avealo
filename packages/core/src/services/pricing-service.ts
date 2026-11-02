import type { Coupon, Currency, DbClient } from "@route66/db";
import { allocate, MINIMUM_CHARGE_MINOR, percentOf, type CheckoutItem } from "@route66/shared";
import { AppError } from "../errors.ts";
import type { Repositories } from "../repositories/index.ts";

export type QuoteLine = {
  planId: string;
  type: CheckoutItem["type"];
  targetEsimId: string | null;
  planName: string;
  dataMb: number | null;
  validityDays: number;
  unitPriceMinor: number;
};

export type Quote = {
  currency: Currency;
  lines: QuoteLine[];
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  coupon: Coupon | null;
};

/** Why a coupon cannot be used right now, or null when it can. */
export function couponProblem(coupon: Coupon, currency: Currency, now: Date): string | null {
  if (!coupon.isActive) return "This coupon is no longer active";
  if (coupon.validFrom && coupon.validFrom > now) return "This coupon is not valid yet";
  if (coupon.validUntil && coupon.validUntil < now) return "This coupon has expired";
  if (coupon.maxRedemptions !== null && coupon.timesRedeemed >= coupon.maxRedemptions) {
    return "This coupon has been fully redeemed";
  }
  if (coupon.amountOffMinor !== null && coupon.currency !== currency) {
    return `This coupon only applies to ${coupon.currency} orders`;
  }
  return null;
}

/** Discount for a subtotal; never more than the subtotal. */
export function couponDiscount(coupon: Coupon, subtotalMinor: number): number {
  const raw =
    coupon.percentOff !== null
      ? percentOf(subtotalMinor, coupon.percentOff)
      : (coupon.amountOffMinor ?? 0);
  return Math.min(raw, subtotalMinor);
}

/**
 * Each item's share of what the customer actually paid (unit price minus its
 * proportional share of the discount). Deterministic, so refunds can recompute it.
 */
export function paidPerItem(
  items: { unitPriceMinor: number }[],
  discountMinor: number,
): number[] {
  const discounts = allocate(
    discountMinor,
    items.map((item) => item.unitPriceMinor),
  );
  return items.map((item, i) => item.unitPriceMinor - (discounts[i] ?? 0));
}

export function createPricingService({ repos }: { repos: Repositories }) {
  return {
    /**
     * Prices a cart from the database — client-sent prices are never trusted.
     * Top-ups require a signed-in owner of the target eSIM.
     */
    async quote(
      input: { items: CheckoutItem[]; currency: Currency; couponCode?: string; userId?: string | null },
      tx?: DbClient,
    ): Promise<Quote> {
      const planIds = [...new Set(input.items.map((item) => item.planId))];
      const plans = new Map(
        (await repos.catalogue.findPlansForPricing(planIds, input.currency, tx)).map((plan) => [
          plan.id,
          plan,
        ]),
      );

      const lines: QuoteLine[] = [];
      for (const [index, item] of input.items.entries()) {
        const plan = plans.get(item.planId);
        if (!plan?.isActive) {
          throw AppError.validation("This plan is not available", { item: index });
        }
        const price = plan.prices[0];
        if (!price) {
          throw AppError.validation(`This plan cannot be bought in ${input.currency}`, {
            item: index,
          });
        }

        if (item.type === "TOP_UP") {
          if (!input.userId) throw AppError.unauthorized("Sign in to top up an eSIM");
          if (!plan.isTopUpAvailable) {
            throw AppError.validation("This plan cannot be used as a top-up", { item: index });
          }
          const esim = item.targetEsimId
            ? await repos.esims.findByIdForUser(item.targetEsimId, input.userId, tx)
            : null;
          if (!esim) throw AppError.notFound("eSIM");
          if (esim.providerId !== plan.providerId) {
            throw AppError.validation("This plan cannot top up that eSIM", { item: index });
          }
          if (esim.status === "EXPIRED" || esim.status === "SUSPENDED") {
            throw AppError.validation("This eSIM can no longer be topped up", { item: index });
          }
        }

        lines.push({
          planId: plan.id,
          type: item.type,
          targetEsimId: item.targetEsimId ?? null,
          planName: plan.name,
          dataMb: plan.dataMb,
          validityDays: plan.validityDays,
          unitPriceMinor: price.amountMinor,
        });
      }

      const subtotalMinor = lines.reduce((sum, line) => sum + line.unitPriceMinor, 0);

      let coupon: Coupon | null = null;
      let discountMinor = 0;
      if (input.couponCode) {
        coupon = await repos.coupons.findByCode(input.couponCode, tx);
        if (!coupon) throw AppError.validation("This coupon does not exist", { field: "couponCode" });
        const problem = couponProblem(coupon, input.currency, new Date());
        if (problem) throw AppError.validation(problem, { field: "couponCode" });
        discountMinor = couponDiscount(coupon, subtotalMinor);
      }

      const totalMinor = subtotalMinor - discountMinor;
      if (totalMinor < MINIMUM_CHARGE_MINOR[input.currency]) {
        throw AppError.validation("The order total is below the minimum card payment");
      }

      return { currency: input.currency, lines, subtotalMinor, discountMinor, totalMinor, coupon };
    },
  };
}

export type PricingService = ReturnType<typeof createPricingService>;
