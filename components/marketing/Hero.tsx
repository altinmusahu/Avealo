"use client";

import { Link } from "@/lib/i18n/navigation";
import { ROUTES } from "@/lib/routes";
import { useState } from "react";
import { HeroScene } from "@/components/marketing/HeroScene";
import { StoreBadges } from "@/components/marketing/StoreBadges";
import { DestinationSearch } from "@/components/plans/DestinationSearch";
import { ArrowRight } from "@/components/ui/icons";
import type { AppStoreLinks } from "@/lib/app-stores";
import type { CatalogueEntry, PlanKind } from "@/lib/catalogue";
import { useMessages } from "@/lib/i18n/client";
import { format } from "@/lib/i18n/format";
import type { Messages } from "@/lib/i18n/types";
import styles from "@/styles/marketing/hero.module.css";

const TABS: PlanKind[] = ["country", "super", "global"];

/** "190+ destinations" from the live catalogue, rounded down to a ten. */
function destinationCount(entries: CatalogueEntry[], t: Messages["home"]["hero"]) {
  const countries = entries.filter((entry) => entry.kind === "country").length;
  return countries >= 20 ? format(t.destinationCount, { count: Math.floor(countries / 10) * 10 }) : t.worldwide;
}

/** The hand-drawn teal underline below the headline. */
function Swoosh({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d="M3 13 C 70 19, 150 5, 240 8 S 360 15, 397 7" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Hero({ entries, stores }: { entries: CatalogueEntry[]; stores: AppStoreLinks }) {
  const t = useMessages().home.hero;
  const [kind, setKind] = useState<PlanKind>("country");
  return (
    <section className={styles.hero} id="top" aria-labelledby="hero-title">
      <HeroScene />

      <div className={`container ${styles.copy}`}>
        <p className={styles.pill}>
          <span className={styles.dot} aria-hidden="true" />
          {format(t.pill, { destinations: destinationCount(entries, t) })}
        </p>
        <h1 id="hero-title" className={styles.title}>
          {t.titleLine1}
          <br />
          <span className={styles.accentWrap}>
            <span className={styles.accent}>
              {t.titleAccent}{" "}
              <span className={styles.lastWord}>
                {t.titleLastWord}<span className={styles.period}>.</span>
                {/* On phones the phrase wraps, so the line sits under the last word only. */}
                <Swoosh className={`${styles.swoosh} ${styles.swooshWord}`} />
              </span>
            </span>
            <Swoosh className={`${styles.swoosh} ${styles.swooshPhrase}`} />
          </span>
        </h1>
        <p className={styles.lede}>
          {t.lede}
        </p>
      </div>

      <div className={`container ${styles.cardWrap}`}>
        <div className={styles.card}>
          <div className={styles.tabs} role="tablist" aria-label={t.tabsLabel}>
            {TABS.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={kind === id}
                aria-controls="hero-search"
                onClick={() => setKind(id)}
              >
                {t.tabs[id]}
              </button>
            ))}
          </div>
          <div id="hero-search" role="tabpanel" className={styles.panel}>
            {kind === "global" ? (
              <Link href={ROUTES.global} className="btn btn--primary">{t.findGlobal} <ArrowRight /></Link>
            ) : <DestinationSearch key={kind} kind={kind} entries={entries} />}
          </div>
        </div>
        <StoreBadges links={stores} tone="chip" className={styles.stores} />
      </div>
    </section>
  );
}
