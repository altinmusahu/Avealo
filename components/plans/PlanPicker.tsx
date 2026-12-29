"use client";

import { Link } from "@/lib/i18n/navigation";
import { ChargedInDollars, useCurrency } from "@/components/currency/Currency";
import { ArrowRight, Cart, Check, Smartphone } from "@/components/ui/icons";
import { PaymentMethods } from "@/components/ui/PaymentMethods";
import { planNetworks, usdMinor, type PlanOption } from "@/lib/catalogue";
import { useMessages, useNamespace, useUnits } from "@/lib/i18n/client";
import { format } from "@/lib/i18n/format";
import { groupPlansByDuration, planDurationKey, selectDurationPlan } from "@/lib/plan-duration";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/plans/plan-picker.module.css";
import { usePlanSelection } from "./PlanSelection";

/** Longer lists, on regional plans, are left to the "Plan details" tab. */
const MAX_NETWORKS = 6;

/** The sticky "Choose your plan" card beside the destination hero. */
export function PlanPicker({ pageSlug }: { pageSlug: string }) {
  const { picker: t, checkPhone } = useNamespace("plans");
  const u = useUnits();
  const unitTexts = useMessages().units;
  const { entry, options, selected, failed, selectPlan } = usePlanSelection();
  const { price } = useCurrency();
  const durationLabel = (option: PlanOption) => (option.dataGb === null ? unitTexts.unlimitedData : u.validity(option.validityDays));
  // Country pages filter by duration; regional and global pages list every plan.
  const groups = entry.kind === "country" ? groupPlansByDuration(options, durationLabel) : [];
  const activeGroup = selected && groups.find((group) => group.key === planDurationKey(selected));
  const visibleOptions = activeGroup?.options ?? options;
  const details = selected?.details;
  const networks = planNetworks(selected);
  const perks = [
    details?.kind === "number" ? t.withNumber : t.dataOnly,
    details?.hotspot ? t.hotspot : null,
    networks.length > MAX_NETWORKS
      ? format(t.networksMany, { count: networks.length })
      : networks.length > 0
        ? format(t.networks, { networks: networks.join(", ") })
        : null,
  ].filter((perk) => perk != null);

  return (
    <section className={styles.card} aria-labelledby="picker-title">
      <h2 id="picker-title" className={styles.title}>
        {t.title}
      </h2>

      {!selected ? (
        <p role="status" className={styles.empty}>
          {failed
            ? t.unavailable
            : t.none}
        </p>
      ) : (
        <>
          {groups.length > 0 && (
            <fieldset className={styles.durations}>
              <legend>{t.duration}</legend>
              <div className={styles.durationButtons}>
                {groups.map((group) => (
                  <button
                    key={group.key}
                    type="button"
                    aria-pressed={activeGroup?.key === group.key}
                    aria-controls="country-plan-options"
                    onClick={() => {
                      const option = selectDurationPlan(group, selected);
                      if (option) selectPlan(option.id);
                    }}
                  >
                    {group.label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset
            id="country-plan-options"
            className={styles.options}
            data-scroll={visibleOptions.length > 6 || undefined}
            data-duration-filtered={groups.length > 0 || undefined}
          >
            <legend className="visually-hidden">
              {format(t.choose, { name: entry.name })}{activeGroup ? `, ${activeGroup.label}` : ""}
            </legend>
            {visibleOptions.map((option) => (
              <label key={option.id} className={styles.option} data-selected={selected.id === option.id || undefined}>
                <input
                  type="radio"
                  name="data-plan"
                  value={option.id}
                  checked={selected.id === option.id}
                  onChange={() => selectPlan(option.id)}
                  className={styles.radio}
                />
                <span className={styles.data}>{u.size(option.dataGb)}</span>
                <span className={styles.validity}>
                  {u.validity(option.validityDays)}
                  {option.details?.kind === "number" && ` · ${t.calls}`}
                </span>
                <strong className={styles.price}>{price(usdMinor(option.price))}</strong>
              </label>
            ))}
          </fieldset>

          <div className={styles.summary} aria-live="polite">
            <div className={styles.summaryText}>
              <p className={styles.summaryLabel}>{t.yourPlan}</p>
              <p className={styles.summaryTitle}>
                {entry.name} · {u.plan(selected)}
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
              <span>{t.total}</span>
              <strong>{price(usdMinor(selected.price))}</strong>
            </div>
          </div>
          <ChargedInDollars usdMinor={usdMinor(selected.price)} className={styles.charged} />

          <div className={styles.actions}>
            <Link
              href={`/checkout/?${new URLSearchParams({ plan: selected.id, from: entry.slug })}`}
              className={styles.buy}
            >
              <Cart width={18} height={18} /> {t.buy} <ArrowRight />
            </Link>
            <Link
              href={`${ROUTES.devices}?back=${encodeURIComponent(`${esimPath(pageSlug)}?plan=${selected.id}`)}`}
              className={styles.checkPhone}
            >
              <Smartphone width={16} height={16} /> {checkPhone}
            </Link>
          </div>
          <PaymentMethods className={styles.payments} />
        </>
      )}
    </section>
  );
}
