"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Star } from "@/components/ui/icons";
import { planOptions, type CatalogueEntry, type PlanOption } from "@/lib/catalogue";
import { cataloguePrice } from "@/lib/destination-presentation";
import { ROUTES, esimPath } from "@/lib/routes";
import info from "@/styles/plans/plan-info.module.css";
import styles from "@/styles/plans/plan-picker.module.css";
import { CoverageNetworks, InstallHelp, PlanDetails } from "./PlanInfo";

const PERKS = ["Data only", "Hotspot allowed"];

export function PlanPicker({
  entry,
  regionalEntry,
  initialPlanId,
  providerPlans,
}: {
  entry: CatalogueEntry;
  regionalEntry: CatalogueEntry | null;
  initialPlanId?: string;
  providerPlans?: PlanOption[] | null;
}) {
  // A shared or "back to your plan" link can point at the regional option (?plan=balkans-10gb).
  const [scope, setScope] = useState<"local" | "regional">(() =>
    regionalEntry && planOptions(regionalEntry).some((option) => option.id === initialPlanId) ? "regional" : "local",
  );
  const [selectedId, setSelectedId] = useState(initialPlanId);
  const preview = providerPlans !== undefined;
  const current = scope === "regional" && regionalEntry ? regionalEntry : entry;
  const options = preview ? providerPlans ?? [] : planOptions(current);
  const otherScope = current === entry ? regionalEntry : entry;
  const previous = otherScope && planOptions(otherScope).find((option) => option.id === selectedId);
  const selected =
    options.find((option) => option.id === selectedId) ??
    options.find((option) => previous && option.dataGb === previous.dataGb) ??
    options.find((option) => option.mostPicked) ??
    options[0];
  const label = (dataGb: number | null) => (dataGb === null ? "Unlimited" : `${dataGb} GB`);
  const currency = preview ? "USD" : undefined;
  const details = selected?.details;
  const perks = details
    ? [
        details.kind === "data" ? "Data only" : "Calls and phone number",
        details.hotspot ? "Hotspot allowed" : null,
        details.network,
      ].filter((perk) => perk !== null)
    : PERKS;

  return (
    <section className={styles.section} aria-labelledby="picker-title">
      <header className={styles.header}>
        <div>
          <h2 id="picker-title">eSIM plans for {entry.name}</h2>
          <p>{preview ? "MegaEsim catalogue preview · Suggested retail prices" : "Choose the data plan that fits your trip."}</p>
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

      {!selected ? (
        <p role="status">{providerPlans === null ? "Plans are temporarily unavailable. Reload the page to try again." : "No plans are available for this destination."}</p>
      ) : (
        <>
          <fieldset className={styles.options} style={{ "--plan-count": Math.min(options.length, 5) } as React.CSSProperties}>
            <legend className="visually-hidden">Choose a data plan for {current.name}</legend>
            {options.map((option) => (
              <label key={option.id} className={styles.option} data-selected={selected.id === option.id || undefined}>
                <input
                  type="radio"
                  name="data-plan"
                  value={option.id}
                  checked={selected.id === option.id}
                  onChange={() => setSelectedId(option.id)}
                  className="visually-hidden"
                />
                {option.mostPicked && (
                  <span className={styles.badge}>
                    <Star width={10} height={10} /> Most popular
                  </span>
                )}
                <span className={styles.data}>{label(option.dataGb)}</span>
                <span className={styles.validity}>
                  {option.validityDays} {option.validityDays === 1 ? "day" : "days"}
                  {option.details?.kind === "number" && " · Calls and number"}
                </span>
                <span className={styles.bottom}>
                  <strong>{cataloguePrice(option.price, currency)}</strong>
                  <span className={styles.arrow} aria-hidden="true"><ArrowRight /></span>
                </span>
              </label>
            ))}
          </fieldset>

          <div className={styles.summary}>
            <div className={styles.summaryText} aria-live="polite">
              <p className={styles.summaryLabel}>Your plan</p>
              <p className={styles.summaryTitle}>
                {current.name} · {details?.name ?? `${label(selected.dataGb)} · ${selected.validityDays} days`}
              </p>
              <ul className={styles.perks}>
                {perks.map((perk) => <li key={perk}>{perk}</li>)}
              </ul>
            </div>
            <div className={styles.total}>
              <span>{preview ? "Suggested retail price" : "Total incl. VAT"}</span>
              <strong>{cataloguePrice(selected.price, currency)}</strong>
            </div>
            <div className={styles.actions}>
              {!preview && (
                <Link href={`${ROUTES.signUp}?plan=${encodeURIComponent(selected.id)}`} className="btn btn--navy">
                  Buy now <ArrowRight />
                </Link>
              )}
              <Link
                href={`${ROUTES.devices}?back=${encodeURIComponent(`${esimPath(entry.slug)}?plan=${selected.id}`)}`}
                className={styles.checkPhone}
              >
                Check my phone
              </Link>
            </div>
          </div>
          {details?.fairUse && <p className={styles.planNote}>{details.fairUse}</p>}
          {details && details.terms.length > 0 && (
            <details className={styles.planNote}>
              <summary>Plan terms</summary>
              <ul>{details.terms.map((term, index) => <li key={index}>{term}</li>)}</ul>
            </details>
          )}
          <div className={info.grid}>
            <CoverageNetworks entry={current} />
            <PlanDetails entry={current} option={selected} />
          </div>
          <InstallHelp />
        </>
      )}
    </section>
  );
}
