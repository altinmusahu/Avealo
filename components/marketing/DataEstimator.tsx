"use client";

import { Link } from "@/lib/i18n/navigation";
import { useId, useState } from "react";
import { ArrowRight, Signal } from "@/components/ui/icons";
import { useLocale, useMessages, useUnits } from "@/lib/i18n/client";
import { format, plural } from "@/lib/i18n/format";
import { ROUTES } from "@/lib/routes";
import panel from "@/styles/marketing/feature-panel.module.css";
import styles from "@/styles/marketing/data-estimator.module.css";

const TRIP_LENGTHS = [3, 7, 10, 14, 21, 30];

/** Rough mobile data per day, in GB, for each usage style (home.dataEstimator.habits). */
const PER_DAY = { light: 0.25, everyday: 0.6, heavy: 1.5 };
type HabitId = keyof typeof PER_DAY;
const HABITS = Object.keys(PER_DAY) as HabitId[];

/** Hotspot sharing roughly adds half again. */
const HOTSPOT_FACTOR = 1.5;
/** The data sizes plans come in; the estimate rounds up to the next one. */
const PLAN_SIZES = [1, 3, 5, 10, 20];

function estimate(days: number, habit: HabitId, hotspot: boolean) {
  const total = days * PER_DAY[habit] * (hotspot ? HOTSPOT_FACTOR : 1);
  return PLAN_SIZES.find((size) => size >= total) ?? null;
}

/** "The right data for your kind of trip": a quick data estimate before choosing a plan. */
export function DataEstimator() {
  const t = useMessages().home.dataEstimator;
  const locale = useLocale();
  const { size } = useUnits();
  const daysId = useId();
  const habitId = useId();
  const hotspotId = useId();
  const [days, setDays] = useState(7);
  const [habit, setHabit] = useState<HabitId>("everyday");
  const [hotspot, setHotspot] = useState(false);

  const gb = estimate(days, habit, hotspot);

  return (
    <section className={`container ${panel.section}`} id="data-estimate" aria-labelledby="data-estimate-title">
      <div className={panel.panel}>
        <div className={panel.copy}>
          <p className="eyebrow">{t.eyebrow}</p>
          <h2 id="data-estimate-title">{t.title}</h2>
          <p className={panel.lead}>
            {t.lead}
          </p>
          <Link href={ROUTES.destinations} className={panel.outline}>
            {t.cta} <ArrowRight />
          </Link>
        </div>

        <div className={panel.tool}>
          <div className={styles.fields}>
            <div>
              <label htmlFor={daysId} className={panel.label}>
                {t.tripLength}
              </label>
              <select id={daysId} className={styles.select} value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {TRIP_LENGTHS.map((length) => (
                  <option key={length} value={length}>
                    {plural(locale, length, t.days)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={habitId} className={panel.label}>
                {t.habitsLabel}
              </label>
              <select
                id={habitId}
                className={styles.select}
                value={habit}
                onChange={(e) => setHabit(e.target.value as HabitId)}
              >
                {HABITS.map((id) => (
                  <option key={id} value={id}>
                    {t.habits[id].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label htmlFor={hotspotId} className={styles.hotspot}>
            <input id={hotspotId} type="checkbox" checked={hotspot} onChange={(e) => setHotspot(e.target.checked)} />
            {t.hotspot}
          </label>

          <div className={styles.result} aria-live="polite">
            <div>
              <p className={styles.resultLabel}>{t.resultLabel}</p>
              <p className={styles.amount}>{gb === null ? t.unlimited : size(gb)}</p>
              <p className={styles.resultBody}>
                {format(hotspot ? t.resultBodyHotspot : t.resultBody, { days, habit: t.habits[habit].short })}
              </p>
            </div>
            <span className={styles.signal} aria-hidden="true">
              <Signal width={26} height={26} />
            </span>
          </div>

          <p className={panel.disclaimer}>
            {t.disclaimer}
          </p>
        </div>
      </div>
    </section>
  );
}
