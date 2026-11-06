"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Star } from "@/components/ui/icons";
import { findEntry, planOptions } from "@/lib/catalogue";
import { cataloguePrice } from "@/lib/destination-presentation";
import { esimPath } from "@/lib/routes";
import styles from "@/styles/marketing/plans.module.css";

const SCOPES = [
  { id: "local", label: "Local", slug: "switzerland" },
  { id: "regional", label: "Regional", slug: "europe-plus" },
  { id: "global", label: "Global", slug: "global" },
] as const;

export function Plans() {
  const [scope, setScope] = useState<(typeof SCOPES)[number]>(SCOPES[0]);
  const entry = findEntry(scope.slug)!;
  const options = planOptions(entry).filter((option) =>
    [3, 10, 20].includes(option.dataGb ?? 0),
  );
  return (
    <section
      className={styles.section}
      id="plans"
      aria-labelledby="plans-title"
    >
      <svg
        className={styles.waves}
        viewBox="0 0 1400 320"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        {Array.from({ length: 9 }, (_, index) => (
          <path
            key={index}
            d="M-70 235C60 135 140 305 300 225S470 20 625 45s185 180 350 150 270-100 500-55"
            transform={`translate(0 ${index * 5})`}
            stroke="currentColor"
            strokeWidth="0.8"
          />
        ))}
      </svg>
      <div className={`container ${styles.inner}`}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>eSIM plans</p>
          <h2 id="plans-title">
            Simple plans for
            <br />
            every journey.
          </h2>
          <p className={styles.destination} aria-live="polite">
            {scope.label} plans · {entry.name}
          </p>
        </header>
        <div className={styles.content}>
          <div
            className={styles.tabs}
            role="group"
            aria-label="Featured plan coverage"
          >
            {SCOPES.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={scope.id === option.id}
                aria-controls="featured-plan-cards"
                onClick={() => setScope(option)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <ul
            className={styles.grid}
            id="featured-plan-cards"
            aria-label={`${entry.name} eSIM plans`}
          >
            {options.map((option) => (
              <li
                key={option.id}
                className={styles.card}
                data-featured={option.mostPicked || undefined}
              >
                {option.mostPicked && (
                  <span className={styles.badge}>
                    <Star width={11} height={11} />
                    Most popular
                  </span>
                )}
                <h3 className={styles.data}>{option.dataGb} GB</h3>
                <p className={styles.validity}>{option.validityDays} days</p>
                <div className={styles.footer}>
                  <span className={styles.price}>
                    {cataloguePrice(option.price)}
                  </span>
                  <Link
                    href={`${esimPath(entry.slug)}?plan=${option.id}`}
                    className={styles.choose}
                    aria-label={`Choose ${option.dataGb} GB for ${entry.name}, ${cataloguePrice(option.price)}`}
                  >
                    <ArrowRight width={21} height={21} />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
