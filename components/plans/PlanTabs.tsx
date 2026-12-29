"use client";

import { useEffect, useRef, useState } from "react";
import { Accordion } from "@/components/ui/Accordion";
import type { FaqItem } from "@/lib/catalogue";
import { useNamespace } from "@/lib/i18n/client";
import info from "@/styles/plans/plan-info.module.css";
import styles from "@/styles/plans/plan-tabs.module.css";
import { CoverageNetworks, InstallHelp, PlanDetails } from "./PlanInfo";
import { usePlanSelection } from "./PlanSelection";

/** `label` is the key of its name in plans.tabs. */
const TABS = [
  { id: "plan-details", label: "details" },
  { id: "installation", label: "installation" },
  { id: "faq", label: "faq" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const isTab = (value: string): value is TabId => TABS.some((tab) => tab.id === value);

/**
 * Plan details, installation steps and FAQ in one tabbed block. Links to
 * #installation or #faq (the hero's quick links) open the matching tab.
 */
export function PlanTabs({ faqs }: { faqs: FaqItem[] }) {
  const t = useNamespace("plans").tabs;
  const { entry, selected } = usePlanSelection();
  const [active, setActive] = useState<TabId>("plan-details");
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const open = () => {
      const hash = window.location.hash.slice(1);
      if (!isTab(hash)) return;
      setActive(hash);
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  const onKeyDown = (event: React.KeyboardEvent) => {
    // Right-to-left pages list the tabs from the right.
    const forward = document.documentElement.dir === "rtl" ? "ArrowLeft" : "ArrowRight";
    const step = event.key === forward ? 1 : event.key === "ArrowRight" || event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const index = (TABS.findIndex((tab) => tab.id === active) + step + TABS.length) % TABS.length;
    setActive(TABS[index].id);
    document.getElementById(`tab-${TABS[index].id}`)?.focus();
  };

  return (
    <section id="plan-details" ref={sectionRef} className={styles.section} aria-label={t.label}>
      <div className={styles.tabs} role="tablist" aria-label={t.label} onKeyDown={onKeyDown}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            aria-controls={`panel-${tab.id}`}
            tabIndex={active === tab.id ? 0 : -1}
            onClick={() => setActive(tab.id)}
          >
            <span id={tab.id === "plan-details" ? undefined : tab.id}>{t[tab.label]}</span>
          </button>
        ))}
      </div>

      <div id="panel-plan-details" role="tabpanel" aria-labelledby="tab-plan-details" hidden={active !== "plan-details"}>
        {selected ? (
          <>
            <div className={info.grid}>
              <CoverageNetworks entry={entry} option={selected} />
              <PlanDetails entry={entry} option={selected} />
            </div>
            {selected.details?.fairUse && <p className={styles.note}>{selected.details.fairUse}</p>}
            {selected.details && selected.details.terms.length > 0 && (
              <details className={styles.note}>
                <summary>{t.terms}</summary>
                <ul>{selected.details.terms.map((term, index) => <li key={index}>{term}</li>)}</ul>
              </details>
            )}
          </>
        ) : (
          <p className={styles.note}>{t.pending}</p>
        )}
      </div>

      <div id="panel-installation" role="tabpanel" aria-labelledby="tab-installation" hidden={active !== "installation"}>
        <InstallHelp />
      </div>

      <div id="panel-faq" role="tabpanel" aria-labelledby="tab-faq" hidden={active !== "faq"}>
        <Accordion
          name="plan-faq"
          variant="cards"
          items={faqs.map((faq, index) => ({ id: `plan-faq-${index}`, title: faq.question, body: <p>{faq.answer}</p> }))}
        />
      </div>
    </section>
  );
}
