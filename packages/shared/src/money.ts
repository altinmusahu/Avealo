import type { Currency } from "./enums.ts";

/** Smallest amount Stripe can charge per currency (minor units). */
export const MINIMUM_CHARGE_MINOR: Record<Currency, number> = {
  EUR: 50,
  CHF: 50,
  USD: 50,
  GBP: 30,
};

/** `percent` of an amount, rounded half up to a whole minor unit. */
export function percentOf(amountMinor: number, percent: number): number {
  return Math.round((amountMinor * percent) / 100);
}

/**
 * Splits `total` across lines in proportion to `weights`. Every share is a whole
 * minor unit; rounding leftovers go to the last line so the shares always sum to
 * `total` exactly (used to spread a coupon discount over order items).
 */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((acc, weight) => acc + weight, 0);
  if (weights.length === 0) return [];
  if (sum === 0) return weights.map((_, i) => (i === weights.length - 1 ? total : 0));

  const shares = weights.map((weight) => Math.floor((total * weight) / sum));
  const leftover = total - shares.reduce((acc, share) => acc + share, 0);
  shares[shares.length - 1] = (shares.at(-1) ?? 0) + leftover;
  return shares;
}

/** Display helper for clients: formatMoney(1290, "CHF", "de-CH") → "CHF 12.90". */
export function formatMoney(amountMinor: number, currency: Currency, locale = "en"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amountMinor / 100);
}
