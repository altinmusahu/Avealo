"use client";

import Link from "next/link";
import { ROUTES } from "@/lib/routes";
import Image from "next/image";
import { useState } from "react";
import { StoreBadges } from "@/components/marketing/StoreBadges";
import { DestinationSearch } from "@/components/plans/DestinationSearch";
import { ArrowRight, Globe, Layers } from "@/components/ui/icons";
import type { AppStoreLinks } from "@/lib/app-stores";
import type { CatalogueEntry, PlanKind } from "@/lib/catalogue";
import styles from "@/styles/marketing/hero.module.css";

const TABS: { kind: PlanKind; label: string; icon: typeof Globe }[] = [
  { kind: "country", label: "Country eSIM", icon: Globe },
  { kind: "super", label: "Regional eSIM", icon: Layers },
  { kind: "global", label: "Global eSIM", icon: Globe },
];

export function Hero({ entries, stores }: { entries: CatalogueEntry[]; stores: AppStoreLinks }) {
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
          Travel eSIMs for
          <br />
          <span>wherever you’re going.</span>
        </h1>
        <p className={styles.lede}>
          Get connected abroad. Choose a data plan for your trip, without swapping physical SIM cards.
        </p>
        <StoreBadges links={stores} tone="glass" className={styles.stores} />
      </div>

      <div className={`container ${styles.cardWrap}`}>
        <div className={styles.card}>
          <div className={styles.tabs} role="tablist" aria-label="eSIM type">
            {TABS.map(({ kind: id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={kind === id}
                aria-controls="hero-search"
                onClick={() => setKind(id)}
              >
                <Icon width={16} height={16} />
                {label}
              </button>
            ))}
          </div>
          <div id="hero-search" role="tabpanel" className={styles.panel}>
            {kind === "global" ? (
              <Link href={ROUTES.global} className="btn btn--primary">Find global plans <ArrowRight /></Link>
            ) : <DestinationSearch key={kind} kind={kind} entries={entries} />}
          </div>
        </div>
      </div>
    </section>
  );
}
