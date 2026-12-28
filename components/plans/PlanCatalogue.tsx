"use client";

import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { useCurrency } from "@/components/currency/Currency";
import { ArrowRight, ChevronDown, Globe, Search } from "@/components/ui/icons";
import { REGIONS, findEntry, usdMinor, type CatalogueEntry, type RegionId } from "@/lib/catalogue";
import { matchesDestination, normalizeDestination } from "@/lib/destination-presentation";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/plans/catalogue.module.css";
import { DestinationCard } from "./DestinationCard";
import { DestinationFlag } from "./DestinationFlag";

type CatalogueKind = "all" | "country" | "regional";
type Region = RegionId | "all";

const POPULAR = ["switzerland", "italy", "turkey", "france"];
/** Regional cards cycle through the same tones as the home page's featured cards. */
const TONES = ["rose", "dusk", "teal", "violet"] as const;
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
  category = "destinations",
  title,
  description,
}: {
  category?: "destinations" | "countries" | "regions";
  title: string;
  description: string;
  breadcrumb: ReactNode;
  entries: CatalogueEntry[];
  unavailable: boolean;
}) {
  const params = useSearchParams();
  const { currency, price } = useCurrency();
  const query = params.get("q") ?? "";
  const region: Region = category === "regions" ? "all" : REGIONS.find((item) => item.id === params.get("region"))?.id ?? "all";
  const legacyRegional = category === "destinations" && ["regional", "global"].includes(params.get("type") ?? "");
  const isRegional = category === "regions";
  const sort = params.get("sort") ?? "popular";

  function changeFilters(values: Record<string, string>) {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(values)) {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    }
    window.history.replaceState(null, "", url);
  }

  const matches = useMemo(() => {
    const stops = query.split(",").map(normalizeDestination).filter(Boolean);
    return entries.filter((entry) => {
      if (!inRegion(entry, region)) return false;
      if (matchesDestination(entry, query)) return true;
      return isRegional && stops.length > 0 && stops.every((stop) => entry.coverage?.some((country) =>
        country.status === "covered" && (normalizeDestination(country.name).includes(stop) || country.code.toLowerCase() === stop)));
    }).sort((a, b) =>
        sort === "name"
          ? a.name.localeCompare(b.name)
          : sort === "price"
            ? Number(a.priceFrom) - Number(b.priceFrom) || a.rank - b.rank
            : a.rank - b.rank,
    );
  }, [entries, query, region, sort, isRegional]);
  const countries = legacyRegional ? [] : matches.filter((entry) => entry.kind === "country");
  const regional = matches.filter((entry) => entry.kind !== "country");
  const popular = POPULAR.map((slug) => findEntry(slug, entries)).filter((entry) => entry !== null);
  const showPopular = popular.length > 0 && !query.trim() && region === "all" && !legacyRegional;
  const prices = entries.flatMap(({ priceFrom }) => priceFrom === null ? [] : [Number(priceFrom)]);
  const lowestPrice = prices.length ? Math.min(...prices).toFixed(2) : null;
  const empty = !countries.length && !regional.length;

  function reset() {
    changeFilters({ q: "", region: "", sort: "", type: "" });
  }

  return (
    <>
      <section className={styles.hero} aria-labelledby="catalogue-title">
        <Image src="/images/backg.png" alt="" fill priority sizes="100vw" className={styles.heroImage} />
        <div className={`container ${styles.heroInner}`}>
          <div className={styles.heroCopy}>
            {breadcrumb}
            <h1 id="catalogue-title">
              {title}
            </h1>
            <p className={styles.lede}>{description}</p>
            <p className={styles.meta}>
              {category === "destinations" ? "Country, regional and global plans" : category === "countries" ? "Single-country coverage" : "Compare coverage across borders"}{lowestPrice !== null && ` · from ${price(usdMinor(lowestPrice))}`}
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
              placeholder={isRegional ? "Search a region or countries, separated by commas" : "Search a destination"}
              value={query}
              onChange={(event) => changeFilters({ q: event.target.value })}
              autoComplete="off"
            />
          </form>
        </div>
      </section>

      <div className="container">
        <div className={styles.filters}>
          {!isRegional && <div className={styles.regions} role="group" aria-label="Region">
            {[{ id: "all" as const, label: "All destinations" }, ...REGIONS].map((option) => (
              <button
                type="button"
                key={option.id}
                aria-pressed={region === option.id}
                onClick={() => changeFilters({ region: option.id === "all" ? "" : option.id })}
              >
                {option.label}
              </button>
            ))}
          </div>}
          <div className={styles.controls}>
            <nav className={styles.segmented} aria-label="Plan type">
              {KINDS.map((option) => {
                const href = option.id === "all" ? ROUTES.destinations : option.id === "country" ? ROUTES.countries : ROUTES.regions;
                return <Link key={option.id} href={href} aria-current={href === ROUTES[category] ? "page" : undefined}>{option.label}</Link>;
              })}
              <Link href={ROUTES.global}>Global</Link>
            </nav>
            <label className={styles.sort}>
              <span className="visually-hidden">Sort by</span>
              <select value={sort} onChange={(event) => changeFilters({ sort: event.target.value === "popular" ? "" : event.target.value })}>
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
              <h2 id="popular-title">Featured destinations</h2>
              {lowestPrice !== null && <p className={styles.note}>Prices per plan, in {currency}</p>}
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
                <h2 id="regional-title">{isRegional ? "Compare regional coverage" : "Regional & global eSIMs"}</h2>
                <p>One eSIM for many countries. Perfect for road trips and multi-stop journeys.</p>
              </div>
            </header>
            <ul className={styles.regional}>
              {regional.map((entry, index) => {
                const global = entry.kind === "global";
                const covered = isRegional ? (entry.coverage ?? []).filter((c) => c.status === "covered") : [];
                return (
                  <li key={entry.slug}>
                    <Link href={esimPath(entry.slug)} className={styles.regionCard} data-tone={TONES[index % TONES.length]}>
                      <span className={styles.regionMark} aria-hidden="true">
                        {!global && entry.code ? entry.code : <Globe />}
                      </span>
                      <div className={styles.regionText}>
                        <small>{entry.tagline ?? (global ? "Worldwide" : "Multi-country")} · {global ? "Global eSIM" : "Regional eSIM"}</small>
                        <h3>{entry.name}</h3>
                        <p>{entry.countryCount} countries</p>
                        {covered.length > 0 && (
                          <p className={styles.coveragePreview}>Includes {covered.slice(0, 4).map((c) => c.name).join(", ")}</p>
                        )}
                        <div className={styles.regionFoot}>
                          <span className={styles.regionExplore}>
                            Explore plans <ArrowRight width={14} height={14} />
                          </span>
                          {entry.priceFrom !== null && (
                            <span>From <strong>{price(usdMinor(entry.priceFrom))}</strong></span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {countries.length > 0 && (
          <section className={styles.section} id="all-destinations" aria-labelledby="all-title">
            <header className={styles.sectionHead}>
              <h2 id="all-title">{category === "countries" ? "Find your country" : "All destinations"}</h2>
              <p className={styles.note} aria-live="polite">
                {countries.length} {countries.length === 1 ? "destination" : "destinations"}
              </p>
            </header>
            <ul className={styles.list}>
              {countries.map((entry) => (
                <li key={entry.slug}>
                  <Link href={esimPath(entry.slug)} className={styles.row}>
                    <DestinationFlag entry={entry} size={34} />
                    <span className={styles.rowText}>
                      <strong>{entry.name}</strong>
                      {entry.priceFrom !== null && <small>From {price(usdMinor(entry.priceFrom))}</small>}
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
            <p>Try another destination or clear your filters.</p>
            <button type="button" className="btn btn--primary btn--sm" onClick={reset}>
              Clear filters
            </button>
          </div>
        )}
      </div>
    </>
  );
}
