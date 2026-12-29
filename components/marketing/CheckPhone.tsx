"use client";

import { Link } from "@/lib/i18n/navigation";
import { useId, useState } from "react";
import { ArrowRight, Check, Search, Smartphone } from "@/components/ui/icons";
import { DEVICE_BRANDS, modelName, type BrandId } from "@/lib/devices";
import { useMessages } from "@/lib/i18n/client";
import { format, rich } from "@/lib/i18n/format";
import { ROUTES } from "@/lib/routes";
import panel from "@/styles/marketing/feature-panel.module.css";
import styles from "@/styles/marketing/check-phone.module.css";

const SUGGESTIONS = ["iPhone 15 Pro", "Galaxy S24", "Pixel 9"];

/** Words that name a variant or brand, not the model: "iPhone 15 Pro" checks against "iPhone 15 series". */
const IGNORED = new Set(["pro", "max", "plus", "ultra", "mini", "fe", "series", "5g", "apple", "samsung", "google", "the"]);
const tokens = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((word) => word && !IGNORED.has(word));

type Result =
  | { kind: "found"; query: string; model: string; brand: BrandId }
  | { kind: "unknown"; query: string }
  | { kind: "vague"; query: string };

function checkDevice(query: string): Result {
  const words = tokens(query);
  // "iPhone" alone matches dozens of models; ask for the number.
  if (!words.some((word) => /\d/.test(word) || /^x[sr]$/.test(word))) return { kind: "vague", query };
  for (const brand of DEVICE_BRANDS) {
    for (const model of brand.models) {
      const modelWords = new Set(tokens(`${brand.label} ${model}`));
      // "Galaxy Z Flip (all models)" covers "Galaxy Z Flip 6": only the name has to match.
      const allModels = /all models/i.test(model);
      const required = allModels ? words.filter((word) => !/\d/.test(word)) : words;
      if (required.length > 0 && required.every((word) => modelWords.has(word))) {
        return { kind: "found", query: query.trim(), model, brand: brand.id };
      }
    }
  }
  return { kind: "unknown", query };
}

/** "Good to go? Check your phone." — a quick model lookup before anyone buys. */
export function CheckPhone() {
  const t = useMessages().home.checkPhone;
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const check = (value = query) => {
    if (!value.trim()) return;
    setQuery(value);
    setResult(checkDevice(value));
  };

  return (
    <section className={`container ${panel.section}`} id="check-phone" aria-labelledby="check-phone-title">
      <div className={panel.panel}>
        <div className={panel.copy}>
          <p className="eyebrow">{t.eyebrow}</p>
          <h2 id="check-phone-title">
            {t.title} <span className={panel.accent}>{t.titleAccent}</span>
          </h2>
          <p className={panel.lead}>
            {t.lead}
          </p>
          <ul className={panel.ticks}>
            <li>
              <Check width={16} height={16} /> {t.tickCapable}
            </li>
            <li>
              <Check width={16} height={16} /> {t.tickUnlocked}
            </li>
          </ul>
          <p className={panel.footnote}>
            {rich(t.footnote, { strong: (text) => <strong>{text}</strong> })}
          </p>
        </div>

        <div className={panel.tool} data-tone="muted">
          <div className={styles.head}>
            <span className={styles.icon} aria-hidden="true">
              <Smartphone width={22} height={22} />
            </span>
            <span>
              <strong>{t.toolTitle}</strong>
              <small>{t.toolSubtitle}</small>
            </span>
            <span className={styles.step} aria-hidden="true">
              {result ? "02" : "01"} / 02
            </span>
          </div>

          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              check();
            }}
          >
            <label htmlFor={inputId} className={panel.label}>
              {t.inputLabel}
            </label>
            <div className={styles.search}>
              <Search width={20} height={20} />
              <input
                id={inputId}
                type="search"
                placeholder={t.placeholder}
                autoComplete="off"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setResult(null);
                }}
              />
            </div>
            <div className={styles.suggestions} role="group" aria-label={t.suggestionsLabel}>
              {SUGGESTIONS.map((suggestion) => (
                <button key={suggestion} type="button" onClick={() => check(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>

            <div aria-live="polite">
              {result && <ResultCard result={result} />}
            </div>

            <button type="submit" className={styles.submit} disabled={!query.trim()}>
              {t.submit} <ArrowRight />
            </button>
          </form>

          <p className={panel.disclaimer}>
            {t.disclaimer}
          </p>
        </div>
      </div>
    </section>
  );
}

function ResultCard({ result }: { result: Result }) {
  const { home, deviceLabels } = useMessages();
  const t = home.checkPhone;
  if (result.kind === "found") {
    return (
      <div className={styles.result} data-kind="ok">
        <strong>
          <Check width={16} height={16} /> {format(t.found, { device: result.query })}
        </strong>
        <p>
          {format(t.foundDetail, { model: modelName(result.model, deviceLabels), note: deviceLabels.notes[result.brand] })}
        </p>
        <Link href={ROUTES.destinations}>
          {t.choosePlan} <ArrowRight width={14} height={14} />
        </Link>
      </div>
    );
  }
  return (
    <div className={styles.result} data-kind="unknown">
      <strong>
        {result.kind === "vague" ? t.vague : format(t.unknown, { device: result.query })}
      </strong>
      {result.kind === "unknown" && (
        <p>
          {rich(t.unknownDetail, { link: (text) => <Link href={ROUTES.devices}>{text}</Link> })}
        </p>
      )}
    </div>
  );
}
