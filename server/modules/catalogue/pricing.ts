import "server-only";

export type PricingRules = { markupBps: number; paymentFeeBps: number; paymentFeeMinor: number };

export const DEFAULT_PRICING: PricingRules = { markupBps: 2000, paymentFeeBps: 0, paymentFeeMinor: 0 };

/** A supplier price in dollars → whole cents. A fraction of a cent rounds up, so the cost is never understated. */
export const costToMinor = (usd: number) => Math.ceil(Number((usd * 100).toFixed(6)));

/** Cost plus markup, rounded up to the cent: 55 at 20% → 66. */
export const retailMinor = (costMinor: number, markupBps: number) => Math.ceil((costMinor * (10_000 + markupBps)) / 10_000);

export const paymentFeeMinor = (priceMinor: number, rules: PricingRules) =>
  Math.ceil((priceMinor * rules.paymentFeeBps) / 10_000) + rules.paymentFeeMinor;

/** What's left of a sale after Keepgo's cost and the payment provider's fee. */
export const profitMinor = (priceMinor: number, costMinor: number, rules: PricingRules) =>
  priceMinor - costMinor - paymentFeeMinor(priceMinor, rules);

type PricedPlan = {
  costMinor: number;
  priceOverrideMinor: number | null;
  allowBelowCost: boolean;
  bundle: { markupBps: number | null } | null;
};

/** The price a plan sells at, and whether it would sell at a loss. */
export function pricePlan(plan: PricedPlan, rules: PricingRules) {
  const priceMinor = plan.priceOverrideMinor ?? retailMinor(plan.costMinor, plan.bundle?.markupBps ?? rules.markupBps);
  const saleBlocked = !plan.allowBelowCost && profitMinor(priceMinor, plan.costMinor, rules) < 0;
  return { priceMinor, saleBlocked };
}
