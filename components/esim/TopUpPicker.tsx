"use client";

import { useState } from "react";
import { useComingSoon } from "@/components/ui/Toast";
import type { TopUpOption } from "@/lib/account/types";
import { formatGb, formatMoney } from "@/lib/format";
import styles from "@/styles/esim/esim-detail.module.css";

export function TopUpPicker({ options }: { options: TopUpOption[] }) {
  // The middle option is the usual pick, so it starts selected.
  const [selectedId, setSelectedId] = useState(options[Math.floor(options.length / 2)]?.id);
  const comingSoon = useComingSoon();
  const selected = options.find((option) => option.id === selectedId);

  return (
    <section className={styles.card} id="top-up" aria-labelledby="top-up-title">
      <h2 id="top-up-title" className={styles.cardTitle}>
        Add more data
      </h2>

      <fieldset className={styles.options}>
        <legend className="visually-hidden">Top-up size</legend>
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
              <strong>{formatGb(option.dataMb)} GB</strong>
              <span>+{option.extraDays} days</span>
              <b>{formatMoney(option.priceMinor, option.currency)}</b>
            </span>
          </label>
        ))}
      </fieldset>

      {selected && (
        <button
          type="button"
          className={`btn btn--primary ${styles.topUpButton}`}
          onClick={() => comingSoon("Checkout")}
        >
          Top up {formatGb(selected.dataMb)} GB · {formatMoney(selected.priceMinor, selected.currency)}
        </button>
      )}
      <p className={styles.topUpNote}>Data is added to this eSIM. No reinstall needed.</p>
    </section>
  );
}
