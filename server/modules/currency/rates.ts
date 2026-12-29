import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { CURRENCIES, CURRENCY_COOKIE, DEFAULT_CURRENCY, isDisplayCurrency, type DisplayCurrency, type Rates } from "@/lib/currency";

/** Frankfurter: free, no key, rates from central banks. https://frankfurter.dev/docs/ */
const RATES_URL = `https://api.frankfurter.dev/v2/rates?base=USD&quotes=${CURRENCIES.filter((code) => code !== "USD").join(",")}`;
const FRESH_MS = 10 * 60_000;
const RETRY_MS = 60_000;
/** Older than this, a rate is no longer shown and prices fall back to dollars. */
const MAX_AGE_MS = 3 * 24 * 60 * 60_000;
const TIMEOUT_MS = 3_000;

const answer = z.array(z.object({ base: z.literal("USD"), quote: z.string(), rate: z.number().positive().finite() }));

export function createRates(fetcher: typeof fetch = fetch, now: () => number = Date.now) {
  let known: { at: number; rates: Rates } | null = null;
  let nextTry = 0;
  let loading: Promise<void> | null = null;

  async function load() {
    try {
      const response = await fetcher(RATES_URL, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const rows = answer.parse(await response.json());
      const rates: Rates = { USD: 1 };
      for (const { quote, rate } of rows) if (isDisplayCurrency(quote)) rates[quote] = rate;
      const missing = CURRENCIES.filter((code) => !rates[code]);
      if (missing.length) throw new Error(`no rate for ${missing.join(", ")}`);
      known = { at: now(), rates };
      nextTry = now() + FRESH_MS;
    } catch (error) {
      nextTry = now() + RETRY_MS;
      console.error("Exchange rates unavailable:", (error as Error).message);
    }
  }

  return async function getRates(): Promise<Rates> {
    if (now() >= nextTry) loading ??= load().finally(() => { loading = null; });
    const usable = () => (known && now() - known.at < MAX_AGE_MS ? known.rates : null);
    // Only the first visitor waits; later refreshes happen behind the last known rates.
    if (!usable() && loading) await loading;
    return usable() ?? { USD: 1 };
  };
}

/** Today's rates, shared by the website's pages and GET /api/currency/rates/. */
export const getRates = createRates();

/** For <CurrencyProvider>: the visitor's own choice, else their account's, else euros. */
export async function getCurrencySettings(preferred?: string): Promise<{ initial: DisplayCurrency; rates: Rates }> {
  const [jar, rates] = await Promise.all([cookies(), getRates()]);
  const chosen = jar.get(CURRENCY_COOKIE)?.value;
  return { initial: isDisplayCurrency(chosen) ? chosen : isDisplayCurrency(preferred) ? preferred : DEFAULT_CURRENCY, rates };
}
