"use client";

import { useState } from "react";
import { CardIntro, loadCardWindow, payInCardWindow } from "@/components/checkout/CardWindow";
import type { TopUpOption } from "@/lib/account/types";
import { ChargedInDollars, useCurrency } from "@/components/currency/Currency";
import { useMessages, useNamespace, useUnits } from "@/lib/i18n/client";
import { format } from "@/lib/i18n/format";
import styles from "@/styles/esim/esim-detail.module.css";

/** The refills this eSIM accepts; paying works like checkout, on Paysera's page or in its card window. */
export function TopUpPicker({ esimId, options }: { esimId: string; options: TopUpOption[] }) {
  const { price, dollars } = useCurrency();
  const t = useNamespace("topUp");
  const payment = useNamespace("payment");
  const { ui, units } = useMessages();
  const u = useUnits();
  const dataText = (option: TopUpOption) => (option.dataMb === null ? units.unlimitedData : u.megabytes(option.dataMb));
  // The middle option is the usual pick, so it starts selected.
  const [selectedId, setSelectedId] = useState(options[Math.floor(options.length / 2)]?.id);
  const [busy, setBusy] = useState(false);
  const [intro, setIntro] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = options.find((option) => option.id === selectedId);

  async function pay(option: TopUpOption) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/users/me/esims/${esimId}/top-ups/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionId: option.id, priceMinor: option.priceMinor }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.data) throw new Error(body?.error?.message ?? payment.errors.startFailed);
      if (body.data.url) {
        window.location.href = body.data.url;
        return;
      }
      setIntro(true);
      await loadCardWindow().catch(() => {
        throw new Error(payment.errors.notLoaded);
      });
      setIntro(false);
      const result = await payInCardWindow(body.data.window);
      if (result.paid) {
        window.location.href = body.data.successUrl;
        return;
      }
      setError(payment.errors[result.error]);
    } catch (err) {
      setError(err instanceof TypeError ? ui.networkError : (err as Error).message); // fetch() throws a TypeError when offline.;
    }
    setIntro(false);
    setBusy(false);
  }

  return (
    <section className={styles.card} id="top-up" aria-labelledby="top-up-title">
      <h2 id="top-up-title" className={styles.cardTitle}>
        {t.title}
      </h2>

      <fieldset className={styles.options} disabled={busy}>
        <legend className="visually-hidden">{t.size}</legend>
        {options.map((option) => (
          <label key={option.id} className={styles.option}>
            <input
              type="radio"
              name="top-up"
              value={option.id}
              checked={option.id === selectedId}
              onChange={() => setSelectedId(option.id)}
            />
            <span className={styles.optionBody}>
              <strong>{dataText(option)}</strong>
              <span>{u.validity(option.extraDays)}</span>
              <b>{price(option.priceMinor)}</b>
            </span>
          </label>
        ))}
      </fieldset>

      {error && (
        <p className={styles.topUpError} role="alert">
          {error}
        </p>
      )}
      {selected && (
        <button type="button" className={`btn btn--primary ${styles.topUpButton}`} disabled={busy} onClick={() => pay(selected)}>
          {busy ? payment.opening : format(t.pay, { data: dataText(selected), price: dollars(selected.priceMinor) })}
        </button>
      )}
      {selected && <ChargedInDollars usdMinor={selected.priceMinor} className={styles.charged} />}
      <p className={styles.topUpNote}>{t.note}</p>
      {intro && selected && <CardIntro total={dollars(selected.priceMinor)} />}
    </section>
  );
}
