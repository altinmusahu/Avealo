"use client";

import { Link } from "@/lib/i18n/navigation";
import { ROUTES } from "@/lib/routes";
import Image from "next/image";
import { useState } from "react";
import { StoreBadges } from "@/components/marketing/StoreBadges";
import { DestinationSearch } from "@/components/plans/DestinationSearch";
import { ArrowRight, Globe, Layers } from "@/components/ui/icons";
import type { AppStoreLinks } from "@/lib/app-stores";
import type { CatalogueEntry, PlanKind } from "@/lib/catalogue";
import { useMessages } from "@/lib/i18n/client";
import styles from "@/styles/marketing/hero.module.css";

const TABS: { kind: PlanKind; icon: typeof Globe }[] = [
  { kind: "country", icon: Globe },
  { kind: "super", icon: Layers },
  { kind: "global", icon: Globe },
];

export function Hero({ entries, stores }: { entries: CatalogueEntry[]; stores: AppStoreLinks }) {
  const t = useMessages().home.hero;
  const [kind, setKind] = useState<PlanKind>("country");
  return (
    <section className={styles.hero} id="top" aria-labelledby="hero-title">
      <div className={styles.photo}>
        <Image
          src="/images/backg.png"
          alt=""
          fill
          priority
          sizes="100vw"
          className={styles.image}
        />
      </div>
      <div className={`container ${styles.copy}`}>
        <h1 id="hero-title" className={styles.title}>
          {t.titleLine1}
          <br />
          <span>{t.titleAccent} {t.titleLastWord}.</span>
        </h1>
        <p className={styles.lede}>
          {t.lede}
        </p>
        <StoreBadges links={stores} tone="glass" className={styles.stores} />
      </div>

      <div className={`container ${styles.cardWrap}`}>
        <div className={styles.card}>
          <div className={styles.tabs} role="tablist" aria-label={t.tabsLabel}>
            {TABS.map(({ kind: id, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={kind === id}
                aria-controls="hero-search"
                onClick={() => setKind(id)}
              >
                <Icon width={16} height={16} />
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
      </div>
    </section>
  );
}
