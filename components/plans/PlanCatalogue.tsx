"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown, Search } from "@/components/ui/icons";
import { REGIONS, findEntry, type CatalogueEntry, type RegionId } from "@/lib/catalogue";
import { cataloguePrice, matchesDestination } from "@/lib/destination-presentation";
import { esimPath } from "@/lib/routes";
import styles from "@/styles/plans/catalogue.module.css";
import { DestinationCard } from "./DestinationCard";
import { DestinationFlag } from "./DestinationFlag";

/** "All / Country / Regional" segmented control. Regional covers super and global plans. */
export type CatalogueKind = "all" | "country" | "regional";
type Region = RegionId | "all";

const POPULAR = ["switzerland", "italy", "turkey", "france"];
const KINDS: { id: CatalogueKind; label: string }[] = [
  { id: "all", label: "All" },
  { id: "country", label: "Country" },
  { id: "regional", label: "Regional" },
];

/** Balkans countries and the Balkans plan show under "Europe". */
const inRegion = (entry: CatalogueEntry, region: Region) =>
  region === "all" ||
  entry.region === region ||
  (region === "europe" && entry.region === "balkans") ||
  entry.kind === "global";

export function PlanCatalogue({
  breadcrumb,
  entries,
  unavailable,
  initialQuery = "",
  initialKind = "all",
}: {
  breadcrumb: ReactNode;
  entries: CatalogueEntry[];
  unavailable: boolean;
  initialQuery?: string;
  initialKind?: CatalogueKind;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [region, setRegion] = useState<Region>("all");
  const [kind, setKind] = useState<CatalogueKind>(initialKind);
  const [sort, setSort] = useState<"popular" | "name" | "price">("popular");

  const matches = useMemo(
    () =>
      entries.filter((entry) => inRegion(entry, region) && matchesDestination(entry, query)).sort((a, b) =>
        sort === "name"
          ? a.name.localeCompare(b.name)
          : sort === "price"
            ? Number(a.priceFrom) - Number(b.priceFrom) || a.rank - b.rank
            : a.rank - b.rank,
      ),
    [entries, query, region, sort],
  );
  const countries = kind === "regional" ? [] : matches.filter((entry) => entry.kind === "country");
  const regional = kind === "country" ? [] : matches.filter((entry) => entry.kind !== "country");
  const popular = POPULAR.map((slug) => findEntry(slug, entries)).filter((entry) => entry !== null);
  const showPopular = popular.length > 0 && !query.trim() && region === "all" && kind !== "regional";
  const prices = entries.flatMap(({ priceFrom }) => priceFrom === null ? [] : [Number(priceFrom)]);
  const lowestPrice = prices.length ? Math.min(...prices).toFixed(2) : null;
  const empty = !countries.length && !regional.length;

  function reset() {
    setQuery("");
    setRegion("all");
    setKind("all");
  }

  return (
    <>
      <section className={styles.hero} aria-labelledby="catalogue-title">
        <Image src="/images/backg.png" alt="" fill priority sizes="100vw" className={styles.heroImage} />
        <div className={`container ${styles.heroInner}`}>
          <div className={styles.heroCopy}>
            {breadcrumb}
            <h1 id="catalogue-title">
              eSIMs<span>.</span>
            </h1>
            <p className={styles.lede}>Find data plans for your next trip.</p>
            <p className={styles.meta}>
              Country, regional and global plans{lowestPrice !== null && ` · from ${cataloguePrice(lowestPrice)}`}
            </p>
          </div>
          <form className={styles.search} role="search" onSubmit={(event) => event.preventDefault()}>
            <Search width={17} height={17} />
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
        </div>
      </section>

      <div className="container">
        <div className={styles.filters}>
          <div className={styles.regions} role="group" aria-label="Region">
            {[{ id: "all" as const, label: "All destinations" }, ...REGIONS].map((option) => (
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
          <div className={styles.controls}>
            <div className={styles.segmented} role="group" aria-label="Plan type">
              {KINDS.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  aria-pressed={kind === option.id}
                  onClick={() => setKind(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <label className={styles.sort}>
              <span className="visually-hidden">Sort by</span>
              <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}>
                <option value="popular">Most popular</option>
                {lowestPrice !== null && <option value="price">Lowest price</option>}
                <option value="name">Name A–Z</option>
              </select>
              <ChevronDown />
            </label>
          </div>
        </div>

        {showPopular && (
          <section className={styles.section} aria-labelledby="popular-title">
            <header className={styles.sectionHead}>
              <h2 id="popular-title">Popular right now</h2>
              {lowestPrice !== null && <p className={styles.note}>Prices per plan, incl. VAT</p>}
            </header>
            <ul className={styles.popular}>
              {popular.map((entry) => (
                <li key={entry.slug}><DestinationCard entry={entry} /></li>
              ))}
            </ul>
          </section>
        )}

        {regional.length > 0 && (
          <section className={styles.section} aria-labelledby="regional-title">
            <header className={styles.sectionHead}>
              <div>
                <h2 id="regional-title">Regional &amp; Global eSIMs</h2>
                <p>One eSIM for many countries. Perfect for road trips and multi-stop journeys.</p>
              </div>
            </header>
            <ul className={styles.regional}>
              {regional.map((entry) => (
                <li key={entry.slug}>
                  <Link href={esimPath(entry.slug)} className={styles.regionCard}>
                    {entry.tagline && <span className={styles.tag}>{entry.tagline}</span>}
                    <h3>{entry.name}</h3>
                    <p>{entry.countryCount} countries</p>
                    <div className={styles.regionFoot}>
                      {entry.priceFrom !== null && (
                        <span>From <strong>{cataloguePrice(entry.priceFrom)}</strong></span>
                      )}
                      <span className={styles.regionArrow} aria-hidden="true">
                        <ArrowRight />
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {countries.length > 0 && (
          <section className={styles.section} id="all-destinations" aria-labelledby="all-title">
            <header className={styles.sectionHead}>
              <h2 id="all-title">All destinations</h2>
              <p className={styles.note} aria-live="polite">
                {countries.length} {countries.length === 1 ? "destination" : "destinations"}
              </p>
            </header>
            <ul className={styles.list}>
              {countries.map((entry) => (
                <li key={entry.slug}>
                  <Link href={esimPath(entry.slug)} className={styles.row}>
                    <DestinationFlag entry={entry} withCode size={34} />
                    <span className={styles.rowText}>
                      <strong>{entry.name}</strong>
                      {entry.priceFrom !== null && <small>From {cataloguePrice(entry.priceFrom)}</small>}
                    </span>
                    <span className={styles.rowArrow} aria-hidden="true">
                      <ArrowRight />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {unavailable ? (
          <div className={styles.empty} role="status">
            <h2>The eSIM catalogue is temporarily unavailable</h2>
            <p>Reload the page to try again.</p>
          </div>
        ) : empty && (
          <div className={styles.empty}>
            <h2>No destinations found</h2>
            <p>Try another country or clear your filters.</p>
            <button type="button" className="btn btn--primary btn--sm" onClick={reset}>
              Clear filters
            </button>
          </div>
        )}
      </div>
    </>
  );
}
