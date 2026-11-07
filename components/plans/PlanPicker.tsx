"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Star } from "@/components/ui/icons";
import { planOptions, type CatalogueEntry } from "@/lib/catalogue";
import { cataloguePrice } from "@/lib/destination-presentation";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/plans/plan-picker.module.css";

const PERKS = ["Data only", "Hotspot allowed", "Starts when you land", "Top up anytime"];

export function PlanPicker({
  entry,
  regionalEntry,
  initialPlanId,
}: {
  entry: CatalogueEntry;
  regionalEntry: CatalogueEntry | null;
  initialPlanId?: string;
}) {
  const [scope, setScope] = useState<"local" | "regional">("local");
  const [selectedSize, setSelectedSize] = useState<number | null>(
    () =>
      (
        planOptions(entry).find((option) => option.id === initialPlanId) ??
        planOptions(entry).find((option) => option.mostPicked)!
      ).dataGb,
  );
  const current = scope === "regional" && regionalEntry ? regionalEntry : entry;
  const options = planOptions(current);
  const selected =
    options.find((option) => option.dataGb === selectedSize) ??
    options.find((option) => option.mostPicked) ??
    options[0];
  const label = (dataGb: number | null) => (dataGb === null ? "Unlimited" : `${dataGb} GB`);

  return (
    <section className={styles.section} aria-labelledby="picker-title">
      <header className={styles.header}>
        <div>
          <h2 id="picker-title">eSIM plans for {entry.name}</h2>
          <p>Choose the data plan that fits your trip.</p>
        </div>
        {entry.kind === "country" && regionalEntry && (
          <div className={styles.scopes} role="group" aria-label="Plan coverage">
            <button type="button" aria-pressed={scope === "local"} onClick={() => setScope("local")}>
              Local
            </button>
            <button type="button" aria-pressed={scope === "regional"} onClick={() => setScope("regional")}>
              {regionalEntry.name}
              {regionalEntry.countryCount && ` (${regionalEntry.countryCount} countries)`}
            </button>
          </div>
        )}
      </header>

      <fieldset className={styles.options} style={{ "--plan-count": options.length } as React.CSSProperties}>
        <legend className="visually-hidden">Choose a data plan for {current.name}</legend>
        {options.map((option) => (
          <label key={option.id} className={styles.option} data-selected={selected.id === option.id || undefined}>
            <input
              type="radio"
              name="data-plan"
              value={option.id}
              checked={selected.id === option.id}
              onChange={() => setSelectedSize(option.dataGb)}
              className="visually-hidden"
            />
            {option.mostPicked && (
              <span className={styles.badge}>
                <Star width={10} height={10} /> Most popular
              </span>
            )}
            <span className={styles.data}>{label(option.dataGb)}</span>
            <span className={styles.validity}>{option.validityDays} days</span>
            <span className={styles.bottom}>
              <strong>{cataloguePrice(option.price)}</strong>
              <span className={styles.arrow} aria-hidden="true">
                <ArrowRight />
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className={styles.summary}>
        <div className={styles.summaryText} aria-live="polite">
          <p className={styles.summaryLabel}>Your plan</p>
          <p className={styles.summaryTitle}>
            {current.name} · {label(selected.dataGb)} · {selected.validityDays} days
          </p>
          <ul className={styles.perks}>
            {PERKS.map((perk) => (
              <li key={perk}>{perk}</li>
            ))}
          </ul>
        </div>
        <div className={styles.total}>
          <span>Total incl. VAT</span>
          <strong>{cataloguePrice(selected.price)}</strong>
        </div>
        <Link href={`${ROUTES.signUp}?plan=${selected.id}`} className="btn btn--navy">
          Buy now <ArrowRight />
        </Link>
      </div>
    </section>
  );
}
