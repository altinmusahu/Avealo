"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "@/components/ui/icons";
import {
  CATALOGUE,
  REGIONS,
  SUPER_PLANS,
  findEntry,
  regionLabel,
  type CatalogueEntry,
  type PlanKind,
  type RegionId,
} from "@/lib/catalogue";
import styles from "@/styles/plans/catalogue.module.css";
import { DestinationCard } from "./DestinationCard";
import { esimPath } from "@/lib/routes";

type KindFilter = "all" | PlanKind;
type SortKey = "popular" | "name";

const KIND_TABS: { id: KindFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "country", label: "Countries" },
  { id: "super", label: "Super plans" },
  { id: "global", label: "Global" },
];

/** Lower-case and strip accents, so "turkiye" finds "Türkiye". */
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

function matches(entry: CatalogueEntry, query: string) {
  if (!query) return true;
  const haystack = fold(`${entry.name} ${entry.code} ${entry.heroCode ?? ""} ${regionLabel(entry.region)}`);
  return haystack.includes(fold(query.trim()));
}

export function PlanCatalogue({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [kind, setKind] = useState<KindFilter>("all");
  const [region, setRegion] = useState<RegionId | "all">("all");
  const [sort, setSort] = useState<SortKey>("popular");

  const results = useMemo(() => {
    const filtered = CATALOGUE.filter(
      (entry) =>
        (kind === "all" || entry.kind === kind) &&
        (region === "all" || entry.region === region) &&
        matches(entry, query),
    );
    return sort === "name"
      ? filtered.sort((a, b) => a.name.localeCompare(b.name))
      : // Countries first in popularity order, multi-country plans after them (as in the design).
        filtered.sort((a, b) => Number(a.kind !== "country") - Number(b.kind !== "country") || a.rank - b.rank);
  }, [query, kind, region, sort]);

  const showSuperPlans = kind !== "country" && region === "all" && !query.trim();

  function reset() {
    setQuery("");
    setKind("all");
    setRegion("all");
  }

  return (
    <div className={styles.catalogue}>
      <form className={styles.search} role="search" onSubmit={(e) => e.preventDefault()}>
        <Search className={styles.searchIcon} />
        <label htmlFor="plan-search" className="visually-hidden">
          Search a country or region
        </label>
        <input
          id="plan-search"
          type="search"
          className={styles.searchInput}
          placeholder="Search a country or region"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
      </form>

      <div className={styles.toolbar}>
        <div className={styles.tabs} role="group" aria-label="Plan type">
          {KIND_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={styles.tab}
              aria-pressed={kind === tab.id}
              onClick={() => setKind(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <label className={styles.sort}>
          <span>Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
            <option value="popular">Most popular</option>
            <option value="name">Name A–Z</option>
          </select>
        </label>
      </div>

      <div className={styles.regions} role="group" aria-label="Region">
        {[{ id: "all" as const, label: "All regions" }, ...REGIONS].map((option) => (
          <button
            key={option.id}
            type="button"
            className={styles.region}
            aria-pressed={region === option.id}
            onClick={() => setRegion(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {showSuperPlans && (
        <section aria-labelledby="super-title">
          <h2 id="super-title" className={styles.sectionTitle}>
            Super plans <span>· one eSIM, many countries</span>
          </h2>
          <ul className={styles.superGrid}>
            {SUPER_PLANS.map(({ slug, label, theme }) => {
              const entry = findEntry(slug)!;
              return (
                <li key={slug}>
                  <Link href={esimPath(slug)} className={styles.superCard} data-theme={theme}>
                    <span className={styles.superLabel}>{label}</span>
                    <strong className={styles.superName}>{entry.name}</strong>
                    <span className={styles.superMeta}>
                      {entry.countryCount} countries · from {entry.priceFrom}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section id="destinations" aria-labelledby="destinations-title" className={styles.results}>
        <header className={styles.resultsHeader}>
          <h2 id="destinations-title" className={styles.sectionTitle}>
            Destinations
          </h2>
          <p aria-live="polite">
            Showing {results.length} {results.length === 1 ? "destination" : "destinations"}
          </p>
        </header>

        {results.length === 0 ? (
          <div className={styles.empty}>
            <p>No plans match “{query}”. Try a country, a region, or a plan type.</p>
            <button type="button" className="btn btn--sm" onClick={reset}>
              Clear filters
            </button>
          </div>
        ) : (
          <ul className={styles.grid}>
            {results.map((entry) => (
              <li key={entry.slug}>
                <DestinationCard entry={entry} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
