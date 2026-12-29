"use client";

import { Link } from "@/lib/i18n/navigation";
import { useId, useMemo, useState, useSyncExternalStore } from "react";
import { Search } from "@/components/ui/icons";
import { planNetworks, type CatalogueEntry, type CoverageCountry, type PlanOption } from "@/lib/catalogue";
import { normalizeDestination } from "@/lib/destination-presentation";
import { useNamespace, useUnits } from "@/lib/i18n/client";
import { format, rich } from "@/lib/i18n/format";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/plans/plan-info.module.css";
import { usePlanSelection } from "./PlanSelection";

/** Opens the contact form with "Before buying" already selected. */
export const ASK_BEFORE_BUYING = `${ROUTES.contact}?topic=before-buying`;

const askLink = { link: (text: string) => <Link href={ASK_BEFORE_BUYING}>{text}</Link> };

function NotConfirmed() {
  const t = useNamespace("plans").info;
  return (
    <span className={styles.unconfirmed}>
      {t.notConfirmed} · <Link href={ASK_BEFORE_BUYING}>{t.askFirst}</Link>
    </span>
  );
}

/**
 * The answers a traveller needs before buying, for the selected option. `null`
 * means the supplier hasn't confirmed it yet: never guess.
 */
function usePlanFacts(entry: CatalogueEntry, option: PlanOption): { label: string; value: string | null }[] {
  const t = useNamespace("plans").facts;
  const { days } = useUnits();
  const { details, validityDays, dataGb } = option;
  const hotspot = details?.hotspot;
  return [
    { label: t.starts, value: entry.kind === "country" ? format(t.startsCountry, { name: entry.name }) : t.startsMulti },
    { label: t.validity, value: validityDays === null ? t.neverExpires : format(t.fromActivation, { days: days(validityDays) }) },
    { label: t.calls, value: details?.kind === "number" ? t.callsIncluded : t.dataOnly },
    { label: t.hotspot, value: hotspot == null ? null : hotspot ? t.allowed : t.notAllowed },
    { label: t.topUps, value: t.topUpsBody },
    ...(dataGb === null ? [{ label: t.fairUse, value: details?.fairUse ?? null }] : []),
  ];
}

/** "Plan details": re-renders whenever the customer picks another size or switches local / regional. */
export function PlanDetails({ entry, option }: { entry: CatalogueEntry; option: PlanOption }) {
  const { info: t, tabs } = useNamespace("plans");
  const facts = usePlanFacts(entry, option);
  return (
    <section className={styles.block} aria-labelledby="plan-details-title">
      <h3 id="plan-details-title">{tabs.details}</h3>
      <dl className={styles.facts}>
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>{fact.value ?? <NotConfirmed />}</dd>
          </div>
        ))}
        <div>
          <dt>{t.worksOn}</dt>
          <dd><NetworkList names={planNetworks(option)} /></dd>
        </div>
      </dl>
    </section>
  );
}

/** A global plan has over a hundred networks: those open on request. */
function NetworkList({ names }: { names: string[] }) {
  const t = useNamespace("plans").info;
  if (names.length === 0) return <NotConfirmed />;
  if (names.length <= 12) return names.join(", ");
  return (
    <details>
      <summary>{format(t.seeAllNetworks, { count: names.length })}</summary>
      {names.join(", ")}
    </details>
  );
}

/** The selected plan's networks under the hero; other plans for the country can use different ones. */
export function CoverageLine() {
  const { entry, selected } = usePlanSelection();
  const t = useNamespace("plans");
  const { countries } = useUnits();
  if (entry.kind !== "country") return entry.countryCount ? countries(Number(entry.countryCount)) : t.catalogue.multiCountry;
  return planNetworks(selected).join(" · ") || format(t.info.partnerNetworks, { name: entry.name });
}

/** "Coverage & networks" of the selected plan: carriers for a country, a searchable country list for a region. */
export function CoverageNetworks({ entry, option }: { entry: CatalogueEntry; option: PlanOption }) {
  const t = useNamespace("plans").info;
  return (
    <section className={styles.block} aria-labelledby="coverage-title">
      <h3 id="coverage-title">{t.coverage}</h3>
      {entry.kind === "country" ? <LocalCoverage entry={entry} option={option} /> : <RegionalCoverage entry={entry} option={option} />}
    </section>
  );
}

function LocalCoverage({ entry, option }: { entry: CatalogueEntry; option: PlanOption }) {
  const t = useNamespace("plans").info;
  const row = entry.coverage?.find((country) => country.code === entry.code);
  return (
    <dl className={styles.facts}>
      <div>
        <dt>{format(t.networksIn, { name: entry.name })}</dt>
        <dd><NetworkList names={planNetworks(option)} /></dd>
      </div>
      <div>
        <dt>{t.speed}</dt>
        <dd>{row?.technology ?? <NotConfirmed />}</dd>
      </div>
    </dl>
  );
}

function RegionalCoverage({ entry, option }: { entry: CatalogueEntry; option: PlanOption }) {
  const t = useNamespace("plans").info;
  const inputId = useId();
  const [query, setQuery] = useState("");
  const countries = entry.coverage;
  const matches = useMemo(() => {
    if (!countries) return [];
    const q = normalizeDestination(query);
    return countries.filter((country) =>
      normalizeDestination(`${country.name} ${country.englishName ?? ""} ${country.code}`).includes(q),
    );
  }, [countries, query]);

  if (!countries?.length) {
    return (
      <p className={styles.empty}>
        {rich(t.confirming, askLink)}
      </p>
    );
  }

  const pendingCount = countries.filter((country) => country.status === "pending").length;
  return (
    <>
      <div className={styles.search}>
        <Search className={styles.searchIcon} />
        <label htmlFor={inputId} className="visually-hidden">
          {format(t.checkLabel, { name: entry.name })}
        </label>
        <input
          id={inputId}
          type="search"
          placeholder={t.checkPlaceholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoComplete="off"
        />
      </div>
      <p className="visually-hidden" aria-live="polite">
        {format(t.listed, { count: matches.length })}
      </p>
      {matches.length === 0 ? (
        <p className={styles.empty}>
          {rich(t.notOnPlan, askLink, { query, name: entry.name })}
        </p>
      ) : (
        <ul className={styles.countries}>
          {matches.map((country) => (
            <CountryRow key={country.code} country={country} networks={option.details?.networks[country.code]} />
          ))}
        </ul>
      )}
      {pendingCount > 0 && (
        <p className={styles.note}>
          {rich(t.pendingNote, askLink)}
        </p>
      )}
    </>
  );
}

type Platform = "iphone" | "android";
const noSubscribe = () => () => {};

/** "Installation & help": iPhone / Android steps, with a same-phone path that skips the QR scan. */
export function InstallHelp() {
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [samePhone, setSamePhone] = useState(false);
  const checkboxId = useId();
  // Server render and hydration show iPhone; then the tab for the phone they're on opens.
  const detected = useSyncExternalStore<Platform>(
    noSubscribe,
    () => (/android/i.test(navigator.userAgent) ? "android" : "iphone"),
    () => "iphone",
  );
  const active = platform ?? detected;
  const { install: t, tabs } = useNamespace("plans");
  const steps = [...t[active][samePhone ? "samePhone" : "qr"], t.land];

  return (
    <section className={`${styles.block} ${styles.install}`} aria-labelledby="install-title">
      <div className={styles.installHeader}>
        <h3 id="install-title">{tabs.installation}</h3>
        <div className={styles.tabs} role="group" aria-label={t.phone}>
          <button type="button" aria-pressed={active === "iphone"} onClick={() => setPlatform("iphone")}>
            iPhone
          </button>
          <button type="button" aria-pressed={active === "android"} onClick={() => setPlatform("android")}>
            Android
          </button>
        </div>
      </div>
      <label className={styles.samePhone} htmlFor={checkboxId}>
        <input id={checkboxId} type="checkbox" checked={samePhone} onChange={(e) => setSamePhone(e.target.checked)} />
        <span>
          {t.samePhone}
          <small>{t.samePhoneHint}</small>
        </span>
      </label>
      <ol className={styles.steps} aria-live="polite">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <ul className={styles.links}>
        <li><Link href={`${ROUTES.faq}?article=no-internet`}>{t.links.noInternet}</Link></li>
        <li><Link href={`${ROUTES.faq}?article=qr-wont-scan`}>{t.links.qrWontScan}</Link></li>
        <li><Link href={`${ROUTES.terms}#cancellations-and-refunds`}>{t.links.refund}</Link></li>
        <li><Link href={`${ROUTES.contact}?topic=installing`}>{t.links.contact}</Link></li>
      </ul>
    </section>
  );
}

function CountryRow({ country, networks }: { country: CoverageCountry; networks: string[] | undefined }) {
  const t = useNamespace("plans").info;
  const detail = [networks?.join(", "), country.technology].filter(Boolean).join(" · ");
  return (
    <li className={styles.country}>
      <span>
        <strong>{country.name}</strong>
        {detail && <small>{detail}</small>}
      </span>
      <span className={styles.status} data-status={country.status}>
        {t.status[country.status]}
      </span>
    </li>
  );
}
