"use client";

import { Link } from "@/lib/i18n/navigation";
import { useId, useMemo, useState, useSyncExternalStore } from "react";
import { Search } from "@/components/ui/icons";
import {
  planFacts,
  planNetworks,
  type CatalogueEntry,
  type CoverageCountry,
  type CoverageStatus,
  type PlanOption,
} from "@/lib/catalogue";
import { normalizeDestination } from "@/lib/destination-presentation";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/plans/plan-info.module.css";
import { usePlanSelection } from "./PlanSelection";

/** Opens the contact form with "Before buying" already selected. */
export const ASK_BEFORE_BUYING = `${ROUTES.contact}?topic=before-buying`;

const STATUS_LABEL: Record<CoverageStatus, string> = {
  covered: "Covered",
  excluded: "Not covered",
  pending: "Awaiting confirmation",
};

const NotConfirmed = () => (
  <span className={styles.unconfirmed}>
    Not confirmed yet · <Link href={ASK_BEFORE_BUYING}>Ask us before you buy</Link>
  </span>
);

/** "Plan details": re-renders whenever the customer picks another size or switches local / regional. */
export function PlanDetails({ entry, option }: { entry: CatalogueEntry; option: PlanOption }) {
  return (
    <section className={styles.block} aria-labelledby="plan-details-title">
      <h3 id="plan-details-title">Plan details</h3>
      <dl className={styles.facts}>
        {planFacts(entry, option).map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>{fact.value ?? <NotConfirmed />}</dd>
          </div>
        ))}
        <div>
          <dt>Works on these networks</dt>
          <dd><NetworkList names={planNetworks(option)} /></dd>
        </div>
      </dl>
    </section>
  );
}

/** A global plan has over a hundred networks: those open on request. */
function NetworkList({ names }: { names: string[] }) {
  if (names.length === 0) return <NotConfirmed />;
  if (names.length <= 12) return names.join(", ");
  return (
    <details>
      <summary>See all {names.length} networks</summary>
      {names.join(", ")}
    </details>
  );
}

/** The selected plan's networks under the hero; other plans for the country can use different ones. */
export function CoverageLine() {
  const { entry, selected } = usePlanSelection();
  if (entry.kind !== "country") return entry.countryCount ? `${entry.countryCount} countries` : "Multi-country";
  return planNetworks(selected).join(" · ") || `Partner networks in ${entry.name}`;
}

/** "Coverage & networks" of the selected plan: carriers for a country, a searchable country list for a region. */
export function CoverageNetworks({ entry, option }: { entry: CatalogueEntry; option: PlanOption }) {
  return (
    <section className={styles.block} aria-labelledby="coverage-title">
      <h3 id="coverage-title">Coverage &amp; networks</h3>
      {entry.kind === "country" ? <LocalCoverage entry={entry} option={option} /> : <RegionalCoverage entry={entry} option={option} />}
    </section>
  );
}

function LocalCoverage({ entry, option }: { entry: CatalogueEntry; option: PlanOption }) {
  const row = entry.coverage?.find((country) => country.code === entry.code);
  return (
    <dl className={styles.facts}>
      <div>
        <dt>Networks in {entry.name}</dt>
        <dd><NetworkList names={planNetworks(option)} /></dd>
      </div>
      <div>
        <dt>Speed</dt>
        <dd>{row?.technology ?? <NotConfirmed />}</dd>
      </div>
    </dl>
  );
}

function RegionalCoverage({ entry, option }: { entry: CatalogueEntry; option: PlanOption }) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const countries = entry.coverage;
  const matches = useMemo(() => {
    if (!countries) return [];
    const q = normalizeDestination(query);
    return countries.filter((country) =>
      normalizeDestination(`${country.name} ${country.code}`).includes(q),
    );
  }, [countries, query]);

  if (!countries?.length) {
    return (
      <p className={styles.empty}>
        We’re confirming the full list of {entry.countryCount ?? "covered"} countries and networks with our
        network partner. Planning a route? <Link href={ASK_BEFORE_BUYING}>Ask us about a specific country</Link>{" "}
        before you buy.
      </p>
    );
  }

  const pendingCount = countries.filter((country) => country.status === "pending").length;
  return (
    <>
      <div className={styles.search}>
        <Search className={styles.searchIcon} />
        <label htmlFor={inputId} className="visually-hidden">
          Check a country on the {entry.name} plan
        </label>
        <input
          id={inputId}
          type="search"
          placeholder="Check a country on your route"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoComplete="off"
        />
      </div>
      <p className="visually-hidden" aria-live="polite">
        {matches.length} {matches.length === 1 ? "country" : "countries"} listed
      </p>
      {matches.length === 0 ? (
        <p className={styles.empty}>
          “{query}” isn’t on the {entry.name} plan. Try a wider regional plan, or{" "}
          <Link href={ASK_BEFORE_BUYING}>ask us which plan covers it</Link>.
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
          Countries marked “Awaiting confirmation” are still being confirmed with our network partner.{" "}
          <Link href={ASK_BEFORE_BUYING}>Ask us</Link> if your trip depends on one of them.
        </p>
      )}
    </>
  );
}

type Platform = "iphone" | "android";
const noSubscribe = () => () => {};

const LAND_STEP = "When you land, choose the Avealo line for mobile data and turn on data roaming for that line.";

const INSTALL_STEPS: Record<Platform, { qr: string[]; samePhone: string[] }> = {
  iphone: {
    qr: [
      "Before you travel, connect to Wi‑Fi and open Settings › Mobile Service (Cellular in some countries) › Add eSIM.",
      "Choose “Use QR Code” and scan the code from your order email or My eSIMs, shown on another screen.",
      "Label the new line “Avealo” and keep your home line as the default for calls and texts.",
      LAND_STEP,
    ],
    samePhone: [
      "Open your order email or My eSIMs on this iPhone, connected to Wi‑Fi.",
      "Touch and hold the QR code and tap “Add eSIM” (iOS 17.4 or later).",
      "Or go to Settings › Mobile Service › Add eSIM › Use QR Code › Enter Details Manually, and use the manual activation code from your order.",
      LAND_STEP,
    ],
  },
  android: {
    qr: [
      "Before you travel, connect to Wi‑Fi and open Settings › Network & internet › SIMs › Add eSIM. On Samsung: Settings › Connections › SIM manager › Add eSIM.",
      "Choose to scan a QR code and scan the code from your order email or My eSIMs, shown on another screen.",
      "Give the new line a name such as “Avealo” and keep your home SIM on for calls and texts.",
      LAND_STEP,
    ],
    samePhone: [
      "Open your order email or My eSIMs on this phone and copy the manual activation code.",
      "Go to Settings › Network & internet › SIMs › Add eSIM (Samsung: Settings › Connections › SIM manager › Add eSIM).",
      "Choose “Enter activation code” (some phones say “Need help?” or “Enter code manually”) and paste the code.",
      LAND_STEP,
    ],
  },
};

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
  const steps = INSTALL_STEPS[active][samePhone ? "samePhone" : "qr"];

  return (
    <section className={`${styles.block} ${styles.install}`} aria-labelledby="install-title">
      <div className={styles.installHeader}>
        <h3 id="install-title">Installation &amp; help</h3>
        <div className={styles.tabs} role="group" aria-label="Your phone">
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
          I’m using this phone
          <small>You can’t scan a QR code on the screen you’re reading it on, so use the manual installation code instead.</small>
        </span>
      </label>
      <ol className={styles.steps} aria-live="polite">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <ul className={styles.links}>
        <li><Link href={`${ROUTES.faq}?article=no-internet`}>I have no internet</Link></li>
        <li><Link href={`${ROUTES.faq}?article=qr-wont-scan`}>My QR code won’t scan</Link></li>
        <li><Link href={`${ROUTES.terms}#cancellations-and-refunds`}>Refund terms</Link></li>
        <li><Link href={`${ROUTES.contact}?topic=installing`}>Contact support</Link></li>
      </ul>
    </section>
  );
}

function CountryRow({ country, networks }: { country: CoverageCountry; networks: string[] | undefined }) {
  const detail = [networks?.join(", "), country.technology].filter(Boolean).join(" · ");
  return (
    <li className={styles.country}>
      <span>
        <strong>{country.name}</strong>
        {detail && <small>{detail}</small>}
      </span>
      <span className={styles.status} data-status={country.status}>
        {STATUS_LABEL[country.status]}
      </span>
    </li>
  );
}
