"use client";

import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { useCurrency } from "@/components/currency/Currency";
import { ArrowRight, ChevronDown, Globe, Search } from "@/components/ui/icons";
import { REGIONS, findEntry, usdMinor, type CatalogueEntry, type RegionId } from "@/lib/catalogue";
import { useLocale, useNamespace, useUnits } from "@/lib/i18n/client";
import { LOCALE_META } from "@/lib/i18n/config";
import { format, plural, rich } from "@/lib/i18n/format";
import { matchesDestination, normalizeDestination } from "@/lib/destination-presentation";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/plans/catalogue.module.css";
import { DestinationCard } from "./DestinationCard";
import { DestinationFlag } from "./DestinationFlag";

type Region = RegionId | "all";

const POPULAR = ["switzerland", "italy", "turkey", "france"];
/** Regional cards cycle through the same tones as the home page's featured cards. */
const TONES = ["rose", "dusk", "teal", "violet"] as const;
const KINDS = [
  { id: "all", href: ROUTES.destinations },
  { id: "country", href: ROUTES.countries },
  { id: "regional", href: ROUTES.regions },
] as const;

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
  const t = useNamespace("plans").catalogue;
  const locale = useLocale();
  const { intl } = LOCALE_META[locale];
  const u = useUnits();
  const params = useSearchParams();
  const { currency, price } = useCurrency();
  const query = params.get("q") ?? "";
  const region: Region = category === "regions" ? "all" : REGIONS.find((id) => id === params.get("region")) ?? "all";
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
        country.status === "covered" && (normalizeDestination(`${country.name} ${country.englishName ?? ""}`).includes(stop) || country.code.toLowerCase() === stop)));
    }).sort((a, b) =>
        sort === "name"
          ? a.name.localeCompare(b.name, intl)
          : sort === "price"
            ? Number(a.priceFrom) - Number(b.priceFrom) || a.rank - b.rank
            : a.rank - b.rank,
    );
  }, [entries, query, region, sort, isRegional, intl]);
  const countries = legacyRegional ? [] : matches.filter((entry) => entry.kind === "country");
  const regional = matches.filter((entry) => entry.kind !== "country");
  const popular = POPULAR.map((slug) => findEntry(slug, entries)).filter((entry) => entry !== null);
  const showPopular = popular.length > 0 && !query.trim() && region === "all" && !legacyRegional;
  const prices = entries.flatMap(({ priceFrom }) => priceFrom === null ? [] : [Number(priceFrom)]);
  const lowestPrice = prices.length ? Math.min(...prices).toFixed(2) : null;
  const empty = !countries.length && !regional.length;

  /** "From €4.20", with the amount in bold on the cards. */
  const from = (priceFrom: string) =>
    rich(t.from, { price: (text) => <strong>{text}</strong> }, { price: price(usdMinor(priceFrom)) });
  const fromText = (priceFrom: string) => rich(t.from, { price: (text) => text }, { price: price(usdMinor(priceFrom)) });
  const names = new Intl.ListFormat(intl, { type: "unit", style: "short" });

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
              {category === "destinations" ? t.metaDestinations : category === "countries" ? t.metaCountries : t.metaRegions}
              {lowestPrice !== null && ` · ${format(t.metaFrom, { price: price(usdMinor(lowestPrice)) })}`}
            </p>
          </div>
          <form className={styles.search} role="search" onSubmit={(event) => event.preventDefault()}>
            <Search width={17} height={17} />
            <label htmlFor="plan-search" className="visually-hidden">
              {t.search}
            </label>
            <input
              id="plan-search"
              type="search"
              placeholder={isRegional ? t.searchRegions : t.search}
              value={query}
              onChange={(event) => changeFilters({ q: event.target.value })}
              autoComplete="off"
            />
          </form>
        </div>
      </section>

      <div className="container">
        <div className={styles.filters}>
          {!isRegional && <div className={styles.regions} role="group" aria-label={t.regionFilter}>
            {(["all", ...REGIONS] as const).map((id) => (
              <button
                type="button"
                key={id}
                aria-pressed={region === id}
                onClick={() => changeFilters({ region: id === "all" ? "" : id })}
              >
                {id === "all" ? t.allDestinations : t.regions[id]}
              </button>
            ))}
          </div>}
          <div className={styles.controls}>
            <nav className={styles.segmented} aria-label={t.kindsLabel}>
              {KINDS.map(({ id, href }) => (
                <Link key={id} href={href} aria-current={href === ROUTES[category] ? "page" : undefined}>{t.kinds[id]}</Link>
              ))}
              <Link href={ROUTES.global}>{t.kinds.global}</Link>
            </nav>
            <label className={styles.sort}>
              <span className="visually-hidden">{t.sort.label}</span>
              <select value={sort} onChange={(event) => changeFilters({ sort: event.target.value === "popular" ? "" : event.target.value })}>
                <option value="popular">{t.sort.popular}</option>
                {lowestPrice !== null && <option value="price">{t.sort.price}</option>}
                <option value="name">{t.sort.name}</option>
              </select>
              <ChevronDown />
            </label>
          </div>
        </div>

        {showPopular && (
          <section className={styles.section} aria-labelledby="popular-title">
            <header className={styles.sectionHead}>
              <h2 id="popular-title">{t.featured}</h2>
              {lowestPrice !== null && <p className={styles.note}>{format(t.pricesIn, { currency })}</p>}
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
                <h2 id="regional-title">{isRegional ? t.compareRegional : t.regionalGlobal}</h2>
                <p>{t.regionalLead}</p>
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
                        <small>{entry.tagline ?? (global ? t.worldwide : t.multiCountry)} · {global ? t.globalEsim : t.regionalEsim}</small>
                        <h3>{entry.name}</h3>
                        <p>{u.countries(Number(entry.countryCount))}</p>
                        {covered.length > 0 && (
                          <p className={styles.coveragePreview}>{format(t.includes, { countries: names.format(covered.slice(0, 4).map((c) => c.name)) })}</p>
                        )}
                        <div className={styles.regionFoot}>
                          <span className={styles.regionExplore}>
                            {t.explorePlans} <ArrowRight width={14} height={14} />
                          </span>
                          {entry.priceFrom !== null && (
                            <span>{from(entry.priceFrom)}</span>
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
              <h2 id="all-title">{category === "countries" ? t.findCountry : t.allDestinations}</h2>
              <p className={styles.note} aria-live="polite">
                {plural(locale, countries.length, t.destinationCount)}
              </p>
            </header>
            <ul className={styles.list}>
              {countries.map((entry) => (
                <li key={entry.slug}>
                  <Link href={esimPath(entry.slug)} className={styles.row}>
                    <DestinationFlag entry={entry} size={34} />
                    <span className={styles.rowText}>
                      <strong>{entry.name}</strong>
                      {entry.priceFrom !== null && <small>{fromText(entry.priceFrom)}</small>}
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
            <h2>{t.unavailable.title}</h2>
            <p>{t.unavailable.body}</p>
          </div>
        ) : empty && (
          <div className={styles.empty}>
            <h2>{t.empty.title}</h2>
            <p>{t.empty.body}</p>
            <button type="button" className="btn btn--primary btn--sm" onClick={reset}>
              {t.empty.clear}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
