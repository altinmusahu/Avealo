"use client";

import { Link } from "@/lib/i18n/navigation";
import { useId, useState } from "react";
import { ArrowRight, Signal } from "@/components/ui/icons";
import { ROUTES } from "@/lib/routes";
import panel from "@/styles/marketing/feature-panel.module.css";
import styles from "@/styles/marketing/data-estimator.module.css";

const TRIP_LENGTHS = [3, 7, 10, 14, 21, 30];

/** Rough mobile data per day, in GB, for each usage style. */
const HABITS = [
  { id: "light", label: "Light — maps & chat", short: "light", perDay: 0.25 },
  { id: "everyday", label: "Everyday — social & web", short: "everyday", perDay: 0.6 },
  { id: "heavy", label: "Heavy — video & streaming", short: "heavy", perDay: 1.5 },
] as const;
type HabitId = (typeof HABITS)[number]["id"];

/** Hotspot sharing roughly adds half again. */
const HOTSPOT_FACTOR = 1.5;
/** The data sizes plans come in; the estimate rounds up to the next one. */
const PLAN_SIZES = [1, 3, 5, 10, 20];

function estimate(days: number, habit: HabitId, hotspot: boolean) {
  const perDay = HABITS.find((item) => item.id === habit)!.perDay;
  const total = days * perDay * (hotspot ? HOTSPOT_FACTOR : 1);
  return PLAN_SIZES.find((size) => size >= total) ?? null;
}

/** "The right data for your kind of trip": a quick data estimate before choosing a plan. */
export function DataEstimator() {
  const daysId = useId();
  const habitId = useId();
  const hotspotId = useId();
  const [days, setDays] = useState(7);
  const [habit, setHabit] = useState<HabitId>("everyday");
  const [hotspot, setHotspot] = useState(false);

  const gb = estimate(days, habit, hotspot);
  const habitLabel = HABITS.find((item) => item.id === habit)!.short;

  return (
    <section className={`container ${panel.section}`} id="data-estimate" aria-labelledby="data-estimate-title">
      <div className={panel.panel}>
        <div className={panel.copy}>
          <p className="eyebrow">Make the data fit</p>
          <h2 id="data-estimate-title">The right data for your kind of trip.</h2>
          <p className={panel.lead}>
            Weekend city break or a month on the road? Get a practical data estimate before picking a plan — based on
            how you actually use your phone.
          </p>
          <Link href={ROUTES.destinations} className={panel.outline}>
            Show matching plans <ArrowRight />
          </Link>
        </div>

        <div className={panel.tool}>
          <div className={styles.fields}>
            <div>
              <label htmlFor={daysId} className={panel.label}>
                Length of your trip
              </label>
              <select id={daysId} className={styles.select} value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {TRIP_LENGTHS.map((length) => (
                  <option key={length} value={length}>
                    {length} days
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={habitId} className={panel.label}>
                Your data habits
              </label>
              <select
                id={habitId}
                className={styles.select}
                value={habit}
                onChange={(e) => setHabit(e.target.value as HabitId)}
              >
                {HABITS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label htmlFor={hotspotId} className={styles.hotspot}>
            <input id={hotspotId} type="checkbox" checked={hotspot} onChange={(e) => setHotspot(e.target.checked)} />
            I’ll also use mobile hotspot
          </label>

          <div className={styles.result} aria-live="polite">
            <div>
              <p className={styles.resultLabel}>Suggested data to consider</p>
              <p className={styles.amount}>{gb === null ? "Unlimited" : `${gb} GB`}</p>
              <p className={styles.resultBody}>
                For {days} days of {habitLabel} use{hotspot ? ", with hotspot" : ""}
              </p>
            </div>
            <span className={styles.signal} aria-hidden="true">
              <Signal width={26} height={26} />
            </span>
          </div>

          <p className={panel.disclaimer}>
            Planning guide only, not a usage guarantee. Video, navigation, background apps and hotspot use can increase
            your data needs.
          </p>
        </div>
      </div>
    </section>
  );
}
