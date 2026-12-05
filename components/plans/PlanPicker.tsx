"use client";

import { Link } from "@/lib/i18n/navigation";
import { ArrowRight, Cart, Check, Smartphone } from "@/components/ui/icons";
import { PaymentMethods } from "@/components/ui/PaymentMethods";
import { cataloguePrice } from "@/lib/destination-presentation";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/plans/plan-picker.module.css";
import { DestinationFlag } from "./DestinationFlag";
import { daysLabel, planSizeLabel, usePlanSelection } from "./PlanSelection";

const PERKS = ["Data only (no calls or SMS)", "Hotspot allowed", "Activate on arrival"];

/** The sticky "Choose your plan" card beside the destination hero. */
export function PlanPicker({ pageSlug }: { pageSlug: string }) {
  const { scopes, current, options, selected, preview, providerPlans, currency, selectScope, selectPlan } =
    usePlanSelection();
  const details = selected?.details;
  const perks = details
    ? [
        details.kind === "data" ? "Data only (no calls or SMS)" : "Calls and phone number",
        details.hotspot ? "Hotspot allowed" : null,
        details.network,
      ].filter((perk) => perk !== null)
    : PERKS;

  return (
    <section className={styles.card} aria-labelledby="picker-title">
      {scopes.length > 1 && (
        <div className={styles.scopes} role="group" aria-label="Plan coverage">
          {scopes.map((scope) => (
            <button
              key={scope.entry.slug}
              type="button"
              aria-pressed={scope.entry.slug === current.slug}
              onClick={() => selectScope(scope.entry.slug)}
            >
              <DestinationFlag entry={scope.entry} size={22} />
              <span>
                {scope.label}
                {scope.hint && <small>{scope.hint}</small>}
              </span>
            </button>
          ))}
        </div>
      )}

      <h2 id="picker-title" className={styles.title}>
        Choose your plan
      </h2>

      {!selected ? (
        <p role="status" className={styles.empty}>
          {providerPlans === null
            ? "Plans are temporarily unavailable. Reload the page to try again."
            : "No plans are available for this destination."}
        </p>
      ) : (
        <>
          <fieldset className={styles.options} data-scroll={options.length > 6 || undefined}>
            <legend className="visually-hidden">Choose a data plan for {current.name}</legend>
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
                {option.mostPicked && <span className={styles.badge}>Most popular</span>}
                <strong className={styles.price}>{cataloguePrice(option.price, currency)}</strong>
              </label>
            ))}
          </fieldset>

          <div className={styles.summary} aria-live="polite">
            <div className={styles.summaryText}>
              <p className={styles.summaryLabel}>Your plan</p>
              <p className={styles.summaryTitle}>
                {current.name} · {details?.name ?? `${planSizeLabel(selected.dataGb)} · ${daysLabel(selected.validityDays)}`}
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
              <span>{preview ? "Total (US dollars)" : "Total incl. VAT"}</span>
              <strong>{cataloguePrice(selected.price, currency)}</strong>
            </div>
          </div>

          <div className={styles.actions}>
            {/* Live MegaEsim plans go to checkout; the built-in sample plans can't be bought yet. */}
            <Link
              href={
                preview
                  ? `/checkout/?${new URLSearchParams({ plan: selected.id, from: current.slug })}`
                  : `${ROUTES.signUp}?plan=${encodeURIComponent(selected.id)}`
              }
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
