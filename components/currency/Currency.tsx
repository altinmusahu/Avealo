"use client";

import { useMessages, useOptionalLocale } from "@/lib/i18n/client";
import { LOCALE_META } from "@/lib/i18n/config";
import { format } from "@/lib/i18n/format";
import { createContext, use, useSyncExternalStore, type ReactNode } from "react";
import {
  convertPrice,
  CURRENCIES,
  formatPrice,
  readCurrencyCookie,
  saveCurrencyCookie,
  type DisplayCurrency,
  type Rates,
} from "@/lib/currency";

const CHANGED = "avealo:currency";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

/** Every price on the page follows at once, without a reload. */
export function setCurrency(currency: DisplayCurrency) {
  saveCurrencyCookie(currency);
  window.dispatchEvent(new Event(CHANGED));
}

const Context = createContext<{ initial: DisplayCurrency; rates: Rates }>({ initial: "USD", rates: { USD: 1 } });

export function CurrencyProvider({ initial, rates, children }: { initial: DisplayCurrency; rates: Rates; children: ReactNode }) {
  return <Context value={{ initial, rates }}>{children}</Context>;
}

export function useCurrency() {
  const { initial, rates } = use(Context);
  const locale = useOptionalLocale();
  const intl = locale ? LOCALE_META[locale].intl : undefined;
  const chosen = useSyncExternalStore(subscribe, () => readCurrencyCookie() ?? initial, () => initial);
  // Without a rate, prices are in dollars, and the menu says so too.
  const currency = rates[chosen] ? chosen : "USD";
  return {
    currency,
    available: CURRENCIES.filter((code) => rates[code]),
    /** US cents → "€4.20" */
    price: (usdMinor: number) => {
      const converted = convertPrice(usdMinor, currency, rates);
      return formatPrice(converted.minor, converted.currency, intl);
    },
    /** US cents → "$4.20": what Paysera charges, whatever currency is shown. */
    dollars: (usdMinor: number) => formatPrice(usdMinor, "USD", intl),
  };
}

/** A price from the catalogue, in the visitor's currency. */
export function Price({ usdMinor }: { usdMinor: number }) {
  return useCurrency().price(usdMinor);
}

/** What will really be charged, wherever the price shown is a conversion. */
export function ChargedInDollars({ usdMinor, className }: { usdMinor: number; className?: string }) {
  const { currency, dollars } = useCurrency();
  const { ui } = useMessages();
  if (currency === "USD") return null;
  return <small className={className}>{format(ui.chargedInDollars, { price: dollars(usdMinor) })}</small>;
}
