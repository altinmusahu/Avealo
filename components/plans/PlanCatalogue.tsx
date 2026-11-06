"use client";
import { useMemo, useState } from "react";
import { Search } from "@/components/ui/icons";
import {
  CATALOGUE,
  REGIONS,
  type PlanKind,
  type RegionId,
} from "@/lib/catalogue";
import { matchesDestination } from "@/lib/destination-presentation";
import styles from "@/styles/plans/catalogue.module.css";
import { DestinationCard } from "./DestinationCard";
const FEATURED = ["switzerland", "italy", "turkey", "france"];
export function PlanCatalogue({
  initialQuery = "",
}: {
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [region, setRegion] = useState<RegionId | "all">("all");
  const [kind, setKind] = useState<"all" | PlanKind>("all");
  const [sort, setSort] = useState("popular");
  const results = useMemo(
    () =>
      CATALOGUE.filter(
        (entry) =>
          (region === "all" ||
            entry.region === region ||
            (region === "europe" && entry.region === "balkans")) &&
          (kind === "all" || entry.kind === kind) &&
          matchesDestination(entry, query),
      ).sort((a, b) => {
        if (sort === "name") return a.name.localeCompare(b.name);
        const aFeatured = FEATURED.indexOf(a.slug),
          bFeatured = FEATURED.indexOf(b.slug);
        return (
          (aFeatured < 0
            ? 100 + Number(a.kind !== "country") * 100 + a.rank
            : aFeatured) -
          (bFeatured < 0
            ? 100 + Number(b.kind !== "country") * 100 + b.rank
            : bFeatured)
        );
      }),
    [query, region, kind, sort],
  );
  function reset() {
    setQuery("");
    setRegion("all");
    setKind("all");
  }
  return (
    <div className={styles.catalogue}>
      <header className={styles.header}>
        <div>
          <h1>eSIMs</h1>
          <p>Find data plans for your trip.</p>
        </div>
        <form
          className={styles.search}
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <Search width={21} height={21} />
          <label htmlFor="plan-search" className="visually-hidden">
            Search a destination
          </label>
          <input
            id="plan-search"
            type="search"
            placeholder="Search a destination"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
          />
        </form>
      </header>
      <div className={styles.regions} role="group" aria-label="Region">
        {[
          { id: "all" as const, label: "All destinations" },
          ...REGIONS.filter((item) => item.id !== "balkans"),
        ].map((option) => (
          <button
            type="button"
            key={option.id}
            aria-pressed={region === option.id}
            onClick={() => setRegion(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className={styles.toolbar}>
        <p aria-live="polite">
          {results.length}{" "}
          {results.length === 1 ? "destination" : "destinations"}
        </p>
        <div className={styles.controls}>
          <label>
            <span className="visually-hidden">Plan type</span>
            <select
              aria-label="Plan type"
              value={kind}
              onChange={(event) =>
                setKind(event.target.value as "all" | PlanKind)
              }
            >
              <option value="all">All plans</option>
              <option value="country">Local eSIMs</option>
              <option value="super">Regional eSIMs</option>
              <option value="global">Global eSIMs</option>
            </select>
          </label>
          <label>
            <span className="visually-hidden">Sort destinations</span>
            <select
              aria-label="Sort destinations"
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="popular">Most popular</option>
              <option value="name">Name A–Z</option>
            </select>
          </label>
        </div>
      </div>
      {results.length ? (
        <ul className={styles.grid}>
          {results.map((entry) => (
            <li key={entry.slug}>
              <DestinationCard entry={entry} />
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.empty}>
          <h2>No destinations found</h2>
          <p>Try another country or clear your filters.</p>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={reset}
          >
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
