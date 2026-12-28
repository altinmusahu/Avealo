import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convertPrice, formatPrice } from "@/lib/currency";
import { signUpSchema } from "@/server/modules/auth/auth.schema";
import { createRates } from "@/server/modules/currency/rates";
import { updateProfileSchema } from "@/server/modules/users/user.schema";

const rows = (eur: number) => [
  { date: "2026-12-28", base: "USD", quote: "CHF", rate: 0.86 },
  { date: "2026-12-28", base: "USD", quote: "EUR", rate: eur },
];
const MINUTE = 60_000;

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => undefined));
afterEach(() => vi.restoreAllMocks());

describe("prices in the visitor's currency", () => {
  it("converts dollars at the given rate", () => {
    expect(convertPrice(420, "EUR", { USD: 1, EUR: 0.935 })).toEqual({ minor: 393, currency: "EUR" });
    expect(convertPrice(420, "USD", { USD: 1, EUR: 0.935 })).toEqual({ minor: 420, currency: "USD" });
    expect(formatPrice(393, "EUR")).toBe("€3.93");
    expect(formatPrice(420, "USD")).toBe("$4.20");
  });

  it("stays in dollars when the rate isn't known", () => {
    expect(convertPrice(420, "EUR", { USD: 1 })).toEqual({ minor: 420, currency: "USD" });
  });
});

describe("exchange rates", () => {
  it("are fetched once, then refreshed after a while", async () => {
    let time = 0;
    let eur = 0.9;
    const fetcher = vi.fn(async () => Response.json(rows(eur)));
    const getRates = createRates(fetcher as typeof fetch, () => time);
    await Promise.all([getRates(), getRates()]);
    expect(await getRates()).toEqual({ USD: 1, EUR: 0.9, CHF: 0.86 });
    expect(fetcher).toHaveBeenCalledTimes(1);

    eur = 0.95;
    time = 11 * MINUTE;
    await getRates();
    await vi.waitFor(async () => expect((await getRates()).EUR).toBe(0.95));
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("keep the last known values through an outage, but not for days", async () => {
    let time = 0;
    let up = true;
    const fetcher = async () => (up ? Response.json(rows(0.9)) : new Response("", { status: 503 }));
    const getRates = createRates(fetcher as typeof fetch, () => time);
    await getRates();
    up = false;
    time = 60 * MINUTE;
    expect((await getRates()).EUR).toBe(0.9);
    time = 4 * 24 * 60 * MINUTE;
    expect(await getRates()).toEqual({ USD: 1 });
  });

  it("are never guessed from an answer that makes no sense", async () => {
    for (const body of [rows(0), rows(-1), [rows(0.9)[0]], { error: "?" }]) {
      const getRates = createRates((async () => Response.json(body)) as typeof fetch);
      expect(await getRates()).toEqual({ USD: 1 });
    }
  });
});

describe("account currency", () => {
  it("is euros by default and can't be pounds", () => {
    const account = { email: "a@example.com", password: "long enough", acceptTerms: true };
    expect(signUpSchema.parse(account).preferredCurrency).toBe("EUR");
    expect(signUpSchema.safeParse({ ...account, preferredCurrency: "GBP" }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ preferredCurrency: "GBP" }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ preferredCurrency: "USD" }).success).toBe(true);
  });
});
