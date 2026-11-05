"use client";

import Link from "next/link";
import { useState } from "react";
import { Smartphone } from "@/components/ui/icons";
import type { PlanOption } from "@/lib/catalogue";
import styles from "@/styles/plans/plan-picker.module.css";
import { ROUTES } from "@/lib/routes";

export function PlanPicker({ name, options }: { name: string; options: PlanOption[] }) {
  const [selectedId, setSelectedId] = useState(
    () => (options.find((option) => option.mostPicked) ?? options[0]).id,
  );
  const selected = options.find((option) => option.id === selectedId) ?? options[0];

  return (
    <aside className={styles.card} aria-labelledby="picker-title">
      <header className={styles.header}>
        <h2 id="picker-title" className={styles.title}>
          Choose your plan
        </h2>
        <span className={styles.vat}>Prices incl. VAT</span>
      </header>

      <fieldset className={styles.options}>
        <legend className="visually-hidden">Data plan for {name}</legend>
        {options.map((option) => (
          <label key={option.id} className={styles.option}>
            <input
              type="radio"
              name="plan"
              value={option.id}
              checked={option.id === selectedId}
              onChange={() => setSelectedId(option.id)}
            />
            <span className={styles.radio} aria-hidden="true" />
            <span className={styles.optionText}>
              <strong>
                {option.dataGb} GB
                {option.mostPicked && <span className={styles.badge}>Most picked</span>}
              </strong>
              <span>Valid {option.validityDays} days</span>
            </span>
            <span className={styles.price}>{option.price}</span>
          </label>
        ))}
      </fieldset>

      <div className={styles.summary}>
        <div>
          <p className={styles.summaryLabel}>
            {name} · {selected.dataGb} GB · {selected.validityDays} days
          </p>
          <p className={styles.summaryPrice}>{selected.price}</p>
        </div>
        {/* Checkout isn't built yet; buying starts with an account. */}
        <Link href={`/sign-up?plan=${selected.id}`} className="btn btn--primary btn--sm">
          Buy now
        </Link>
      </div>

      <Link href={ROUTES.devices} className={styles.compat}>
        <Smartphone />
        Is my phone eSIM-compatible?
      </Link>
    </aside>
  );
}
