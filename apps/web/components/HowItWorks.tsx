"use client";

import { useEffect, useState } from "react";
import { steps } from "@/lib/content";
import { Phone } from "./Phone";
import styles from "./HowItWorks.module.css";

const STEP_MS = 4200;

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  const autoplay = !paused && !reducedMotion;

  useEffect(() => {
    if (!autoplay) return;
    const id = window.setTimeout(() => setActive((i) => (i + 1) % steps.length), STEP_MS);
    return () => window.clearTimeout(id);
  }, [active, autoplay]);

  return (
    <section className={styles.section} id="how-it-works" aria-labelledby="how-title">
      <div className={`container ${styles.grid}`}>
        <div
          className={styles.copy}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <div data-reveal>
            <p className="eyebrow">How it works</p>
            <h2 id="how-title" className={styles.title}>
              <span className="display">Three taps.</span>
              <span className={`serif ${styles.accent}`}>zero SIM pins.</span>
            </h2>
          </div>

          <ol className={styles.steps}>
            {steps.map((step, i) => {
              const isActive = i === active;
              return (
                <li
                  key={step.title}
                  data-reveal
                  style={{ "--reveal-delay": `${120 + i * 90}ms` } as React.CSSProperties}
                >
                  <button
                    type="button"
                    className={styles.step}
                    aria-current={isActive ? "step" : undefined}
                    data-active={isActive || undefined}
                    onClick={() => setActive(i)}
                  >
                    <span className={styles.number}>{i + 1}</span>
                    <span>
                      <span className={styles.stepTitle}>{step.title}</span>
                      <span className={styles.stepBody}>{step.body}</span>
                    </span>
                    {isActive && autoplay && (
                      <span
                        key={active}
                        className={styles.progress}
                        style={{ animationDuration: `${STEP_MS}ms` }}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        <div
          className={styles.visual}
          data-reveal
          style={{ "--reveal-delay": "150ms" } as React.CSSProperties}
        >
          <span className={`${styles.blob} ${styles.blobPeach}`} aria-hidden="true" />
          <span className={`${styles.blob} ${styles.blobSun}`} aria-hidden="true" />
          <Phone step={active} />
        </div>
      </div>
    </section>
  );
}
