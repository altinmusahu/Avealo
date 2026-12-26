"use client";

import { Link } from "@/lib/i18n/navigation";
import { ArrowRight, Cart, Check, Smartphone } from "@/components/ui/icons";
import { PaymentMethods } from "@/components/ui/PaymentMethods";
import { daysLabel, planSizeLabel } from "@/lib/catalogue";
import { cataloguePrice } from "@/lib/destination-presentation";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/plans/plan-picker.module.css";
import { usePlanSelection } from "./PlanSelection";

/** The sticky "Choose your plan" card beside the destination hero. */
export function PlanPicker({ pageSlug }: { pageSlug: string }) {
  const { entry, options, selected, failed, selectPlan } = usePlanSelection();
  const details = selected?.details;
  const perks = [
    details?.kind === "number" ? "Phone number, calls and SMS included" : "Data only (no calls or SMS)",
    details?.hotspot ? "Hotspot allowed" : null,
    details?.network,
  ].filter((perk) => perk != null);

  return (
    <section className={styles.card} aria-labelledby="picker-title">
      <h2 id="picker-title" className={styles.title}>
        Choose your plan
      </h2>

      {!selected ? (
        <p role="status" className={styles.empty}>
          {failed
            ? "Plans are temporarily unavailable. Reload the page to try again."
            : "No plans are available for this destination."}
        </p>
      ) : (
        <>
          <fieldset className={styles.options} data-scroll={options.length > 6 || undefined}>
            <legend className="visually-hidden">Choose a data plan for {entry.name}</legend>
            {options.map((option) => (
              <label key={option.id} className={styles.option} data-selected={selected.id === option.id || undefined}>
                <input
                  type="radio"
                  name="data-plan"
                  value={option.id}
                  checked={selected.id === option.id}
                  onChange={() => selectPlan(option.id)}
                  className={styles.radio}
                />
                <span className={styles.data}>{planSizeLabel(option.dataGb)}</span>
                <span className={styles.validity}>
                  {daysLabel(option.validityDays)}
                  {option.details?.kind === "number" && " · Calls"}
                </span>
                <strong className={styles.price}>{cataloguePrice(option.price)}</strong>
              </label>
            ))}
          </fieldset>

          <div className={styles.summary} aria-live="polite">
            <div className={styles.summaryText}>
              <p className={styles.summaryLabel}>Your plan</p>
              <p className={styles.summaryTitle}>
                {entry.name} · {details?.name ?? `${planSizeLabel(selected.dataGb)} · ${daysLabel(selected.validityDays)}`}
              </p>
              <ul className={styles.perks}>
                {perks.map((perk) => (
                  <li key={perk}>
                    <Check width={14} height={14} />
                    {perk}
                  </li>
                ))}
              </ul>
            </div>
            <div className={styles.total}>
              <span>Total (US dollars)</span>
              <strong>{cataloguePrice(selected.price)}</strong>
            </div>
          </div>

          <div className={styles.actions}>
            <Link
              href={`/checkout/?${new URLSearchParams({ plan: selected.id, from: entry.slug })}`}
              className={styles.buy}
            >
              <Cart width={18} height={18} /> Buy eSIM now <ArrowRight />
            </Link>
            <Link
              href={`${ROUTES.devices}?back=${encodeURIComponent(`${esimPath(pageSlug)}?plan=${selected.id}`)}`}
              className={styles.checkPhone}
            >
              <Smartphone width={16} height={16} /> Check my phone
            </Link>
          </div>
          <PaymentMethods className={styles.payments} />
        </>
      )}
    </section>
  );
}
