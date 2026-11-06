"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Smartphone } from "@/components/ui/icons";
import { planOptions, type CatalogueEntry } from "@/lib/catalogue";
import { cataloguePrice } from "@/lib/destination-presentation";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/plans/plan-picker.module.css";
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
  const dataLabel =
    selected.dataGb === null ? "Unlimited" : `${selected.dataGb} GB`;
  return (
    <section className={styles.section} aria-labelledby="picker-title">
      <header className={styles.header}>
        <div>
          <h2 id="picker-title">eSIM plans for {current.name}</h2>
          <p>Choose the data plan that fits your trip.</p>
        </div>
        {entry.kind === "country" && regionalEntry && (
          <div
            className={styles.scopes}
            role="group"
            aria-label="Plan coverage"
          >
            <button
              type="button"
              aria-pressed={scope === "local"}
              onClick={() => setScope("local")}
            >
              Local
            </button>
            <button
              type="button"
              aria-pressed={scope === "regional"}
              onClick={() => setScope("regional")}
            >
              {regionalEntry.name}
            </button>
          </div>
        )}
      </header>
      {scope === "regional" && (
        <p className={styles.coverageNote}>
          One regional eSIM for your trip across {current.name}. Check coverage
          before travelling.
        </p>
      )}
      <fieldset
        className={styles.options}
        style={{ "--plan-count": options.length } as React.CSSProperties}
      >
        <legend className="visually-hidden">
          Choose a data plan for {current.name}
        </legend>
        {options.map((option) => (
          <div
            key={option.id}
            className={styles.option}
            data-selected={selected.id === option.id}
          >
            {option.mostPicked && (
              <span className={styles.badge}>
                <span aria-hidden="true">★</span> Most popular
              </span>
            )}
            <label className={styles.selection}>
              <input
                type="radio"
                name="data-plan"
                value={option.id}
                checked={selected.id === option.id}
                onChange={() => setSelectedSize(option.dataGb)}
              />
              <span className={styles.data}>
                {option.dataGb === null ? "Unlimited" : `${option.dataGb} GB`}
              </span>
              <span className={styles.validity}>
                {option.validityDays} days
              </span>
            </label>
            <div className={styles.bottom}>
              <strong>{cataloguePrice(option.price)}</strong>
              <Link
                href={`${ROUTES.signUp}?plan=${option.id}`}
                className={styles.buy}
                aria-label={`Buy ${option.dataGb === null ? "unlimited data" : `${option.dataGb} GB`} for ${current.name}, ${cataloguePrice(option.price)}`}
              >
                <ArrowRight width={20} height={20} />
              </Link>
            </div>
          </div>
        ))}
      </fieldset>
      <div className={styles.summary}>
        <p aria-live="polite">
          <strong>
            {current.name} · {dataLabel}
          </strong>
          <span>
            {selected.validityDays} days · {cataloguePrice(selected.price)}
          </span>
        </p>
        <Link
          href={`${ROUTES.signUp}?plan=${selected.id}`}
          className="btn btn--primary btn--sm"
        >
          Buy now <ArrowRight />
        </Link>
      </div>
      <Link href={ROUTES.devices} className={styles.compat}>
        <Smartphone width={16} height={18} />
        Is my phone eSIM-compatible?
      </Link>
    </section>
  );
}
