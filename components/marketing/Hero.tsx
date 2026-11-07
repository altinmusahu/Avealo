"use client";

import Image from "next/image";
import { useState } from "react";
import { DestinationSearch } from "@/components/plans/DestinationSearch";
import { Bolt, CreditCard, Globe, Layers, Signal } from "@/components/ui/icons";
import type { PlanKind } from "@/lib/catalogue";
import styles from "@/styles/marketing/hero.module.css";

const TABS: { kind: PlanKind; label: string; icon: typeof Globe }[] = [
  { kind: "country", label: "Country eSIM", icon: Globe },
  { kind: "super", label: "Regional eSIM", icon: Layers },
  { kind: "global", label: "Global eSIM", icon: Globe },
];

export function Hero() {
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
          Data for your
          <br />
          next <span>destination.</span>
        </h1>
        <p className={styles.lede}>
          Get online in 190+ countries with an eSIM.
          <br />
          No physical SIM, no roaming fees, no hassle.
        </p>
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
            <DestinationSearch key={kind} kind={kind} />
          </div>
        </div>
      </div>
    </section>
  );
}
