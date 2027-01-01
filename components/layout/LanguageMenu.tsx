"use client";

import { useEffect, useId, useRef, useState } from "react";
import { setCurrency, useCurrency } from "@/components/currency/Currency";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { Check, ChevronDown } from "@/components/ui/icons";
import { CURRENCY_SYMBOL, type DisplayCurrency } from "@/lib/currency";
import { useApi, useLocale, useMessages } from "@/lib/i18n/client";
import { LOCALE_META, LOCALES, type Locale } from "@/lib/i18n/config";
import { format } from "@/lib/i18n/format";
import { usePathname, switchLocale } from "@/lib/i18n/navigation";
import styles from "@/styles/layout/language-menu.module.css";

/**
 * Language and currency picker; neither needs an account. Each language is a real link
 * to the current page in that language (crawlable, works without JS); with
 * JS the choice is also saved to the signed-in account and the query string
 * is kept.
 *
 * English links go through /en/… on purpose: proxy.ts redirects that to the
 * unprefixed URL and remembers English, even when opened in a new tab.
 */
export function LanguageMenu({
  signedIn,
  triggerClassName,
}: {
  signedIn: boolean;
  /** The header's pill style, which also adapts to the overlay hero. */
  triggerClassName: string;
}) {
  const api = useApi();
  const messages = useMessages();
  const t = messages.common.language;
  const currencyNames = messages.settings.preferences.currencies;
  const { currency, available } = useCurrency();
  const locale = useLocale();
  const path = usePathname();
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [open]);

  async function choose(event: React.MouseEvent<HTMLAnchorElement>, next: Locale) {
    // Let modified clicks (new tab, new window) behave like normal links.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (next === locale) return setOpen(false);
    // Keep the account's language in step, so emails can follow it too.
    if (signedIn) await api("/users/me", { method: "PATCH", body: { locale: next } });
    switchLocale(next);
  }

  function chooseCurrency(next: DisplayCurrency) {
    setCurrency(next);
    setOpen(false);
    trigger.current?.focus();
    // Keep the account in step, so other devices follow. The choice already holds here either way.
    if (signedIn) void api("/users/me", { method: "PATCH", body: { preferredCurrency: next } });
  }

  return (
    <div className={styles.root} ref={root}>
      <button
        ref={trigger}
        type="button"
        className={triggerClassName}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={format(t.current, { language: LOCALE_META[locale].nativeName, currency })}
        onClick={() => setOpen((value) => !value)}
      >
        <DestinationFlag entry={{ kind: "country", code: LOCALE_META[locale].flag }} size={20} /> {locale.toUpperCase()} · {CURRENCY_SYMBOL[currency]} {currency} <ChevronDown />
      </button>

      <div id={menuId} className={styles.menu} hidden={!open}>
        <p className={styles.heading}>{t.menuLabel}</p>
        <ul>
          {LOCALES.map((code) => (
            <li key={code}>
              <a
                href={`/${code}${path}`}
                hrefLang={code}
                lang={code}
                aria-current={code === locale ? "true" : undefined}
                onClick={(event) => void choose(event, code)}
              >
                <DestinationFlag entry={{ kind: "country", code: LOCALE_META[code].flag }} size={24} className={styles.flag} />
                {LOCALE_META[code].nativeName}
                {code === locale && <Check className={styles.check} width={16} height={16} />}
              </a>
            </li>
          ))}
        </ul>
        <p className={styles.heading}>{t.currencyMenuLabel}</p>
        <ul>
          {available.map((code) => (
            <li key={code}>
              <button type="button" aria-pressed={code === currency} onClick={() => chooseCurrency(code)}>
                <span className={styles.symbol} aria-hidden="true">{CURRENCY_SYMBOL[code]}</span>
                {currencyNames[code]}
                {code === currency && <Check className={styles.check} width={16} height={16} />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
