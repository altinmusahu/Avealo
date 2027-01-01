/**
 * The currencies visitors can see prices in. Plans are priced and paid in US
 * dollars; the other currencies are a conversion at today's rate, for display.
 */
export const CURRENCIES = ["EUR", "USD", "CHF"] as const;
export type DisplayCurrency = (typeof CURRENCIES)[number];
export const DEFAULT_CURRENCY: DisplayCurrency = "EUR";

/** Shown next to the code in the currency picker. The franc has no sign of its own; "Fr." is what Swiss shops write. */
export const CURRENCY_SYMBOL: Record<DisplayCurrency, string> = { EUR: "€", USD: "$", CHF: "Fr." };

/** What one US dollar is worth. A currency without a known rate is left out. */
export type Rates = Partial<Record<DisplayCurrency, number>>;

/** Remembers the visitor's choice, signed in or not. Not httpOnly: the menu writes it. */
export const CURRENCY_COOKIE = "avealo_currency";
const CURRENCY_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const isDisplayCurrency = (value: unknown): value is DisplayCurrency =>
  typeof value === "string" && (CURRENCIES as readonly string[]).includes(value);

/**
 * An amount in a language's own notation. In Arabic, "US$" is marked as one
 * left-to-right piece: the $ would otherwise end up in front of it ("$US").
 */
export const formatMoney = (minor: number, intl: string, options: Intl.NumberFormatOptions & { currency: string }) =>
  new Intl.NumberFormat(intl, { style: "currency", ...options })
    .formatToParts(minor / 100)
    .map(({ type, value }) => (type === "currency" && intl.startsWith("ar") ? `\u2066${value}\u2069` : value))
    .join("");

/** 420, "EUR" → "€4.20", or "4,20 €" in German (`intl` is the language's Intl name) */
export const formatPrice = (minor: number, currency: DisplayCurrency, intl = "en-GB") =>
  formatMoney(minor, intl, { currency, currencyDisplay: "narrowSymbol" });

/** US cents in the visitor's currency; stays in dollars when the rate isn't known. */
export function convertPrice(usdMinor: number, currency: DisplayCurrency, rates: Rates) {
  const rate = rates[currency];
  return currency === "USD" || !rate
    ? { minor: usdMinor, currency: "USD" as const }
    : { minor: Math.round(usdMinor * rate), currency };
}

/** Browser only. */
export function readCurrencyCookie(): DisplayCurrency | null {
  const value = document.cookie.match(new RegExp(`(?:^|; )${CURRENCY_COOKIE}=([A-Z]{3})(?:;|$)`))?.[1];
  return isDisplayCurrency(value) ? value : null;
}

/** Browser only. */
export function saveCurrencyCookie(currency: DisplayCurrency) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CURRENCY_COOKIE}=${currency}; Path=/; Max-Age=${CURRENCY_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
}
