"use client";

import { useState } from "react";
import { Price } from "@/components/currency/Currency";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { ArrowRight, Check } from "@/components/ui/icons";
import { useLocale, useMessages } from "@/lib/i18n/client";
import { plural } from "@/lib/i18n/format";
import { Link } from "@/lib/i18n/navigation";
import { ROUTES, esimPath } from "@/lib/routes";
import type { UnlimitedGroup } from "@/lib/unlimited-plans";
import styles from "@/styles/marketing/unlimited-plans.module.css";

const MAX_OFFERS = 8;
/** The trip length shown first, when it's on sale. */
const DEFAULT_DAYS = 3;

/** Unlimited data plans at live prices, by trip length. Hidden when none are on sale. */
export function UnlimitedPlans({ groups }: { groups: UnlimitedGroup[] }) {
  const t = useMessages().home.unlimited;
  const locale = useLocale();
  const [days, setDays] = useState(DEFAULT_DAYS);
  const active = groups.find((group) => group.days === days) ?? groups[0];
  if (!active) return null;

  return (
    <section className={`container ${styles.section}`} id="unlimited" aria-labelledby="unlimited-title">
      <div className={styles.panel}>
        <div className={styles.copy}>
          <span className={styles.infinity} aria-hidden="true">
            <svg viewBox="0 0 120 60" fill="none">
              <path d="M60 30C48 12 38 6 28 6a24 24 0 0 0 0 48c10 0 20-6 32-24S82 6 92 6a24 24 0 0 1 0 48c-10 0-20-6-32-24Z" />
            </svg>
          </span>
          <p className={styles.eyebrow}>{t.eyebrow}</p>
          <h2 id="unlimited-title">
            {t.title} <span>{t.titleAccent}</span>
          </h2>
          <p className={styles.lead}>{t.lead}</p>
          <ul className={styles.ticks}>
            {t.benefits.map((benefit) => (
              <li key={benefit}>
                <Check width={16} height={16} /> {benefit}
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.offers}>
          <fieldset className={styles.days}>
            <legend>{t.tripLength}</legend>
            <div>
              {groups.map((group) => (
                <button
                  key={group.days}
                  type="button"
                  aria-pressed={group === active}
                  aria-controls="unlimited-offers"
                  onClick={() => setDays(group.days)}
                >
                  {plural(locale, group.days, t.days)}
                </button>
              ))}
            </div>
          </fieldset>

          <ul id="unlimited-offers" className={styles.list}>
            {active.offers.slice(0, MAX_OFFERS).map((offer) => (
              <li key={offer.slug}>
                <Link href={`${esimPath(offer.slug)}?plan=${offer.planId}`} className={styles.offer}>
                  <DestinationFlag entry={offer} size={34} />
                  <span className={styles.place}>
                    <strong>{offer.name}</strong>
                    <small>{offer.includesCalls ? t.withCalls : t.dataOnly}</small>
                  </span>
                  <span className={styles.price}>
                    <Price usdMinor={offer.priceMinor} />
                  </span>
                  <ArrowRight width={14} height={14} />
                </Link>
              </li>
            ))}
          </ul>

          <Link href={ROUTES.destinations} className={styles.all}>
            {t.seeAll} <ArrowRight />
          </Link>
          <p className={styles.note}>{t.note}</p>
        </div>
      </div>
    </section>
  );
}
