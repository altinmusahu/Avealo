"use client";

import { useMemo, useState } from "react";
import { Check, Search } from "@/components/ui/icons";
import { brandName, DEVICE_BRANDS, modelName, type BrandId } from "@/lib/devices";
import { useMessages, useNamespace } from "@/lib/i18n/client";
import { format } from "@/lib/i18n/format";
import styles from "@/styles/devices/devices.module.css";

const fold = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function DeviceChecker() {
  const t = useNamespace("devices");
  const labels = useMessages().deviceLabels;
  const [brand, setBrand] = useState<BrandId>("apple");
  const [query, setQuery] = useState("");

  const active = DEVICE_BRANDS.find((b) => b.id === brand)!;
  const searching = query.trim().length > 0;

  // A search looks across every brand, so "galaxy s23" works from the Apple tab too.
  const matches = useMemo(() => {
    const words = fold(query).split(" ").filter(Boolean);
    return DEVICE_BRANDS.flatMap((b) =>
      b.models
        .filter((model) => words.every((word) => fold(`${b.label} ${model}`).includes(word)))
        .map((model) => ({ brand: b, model })),
    );
  }, [query]);

  const items = searching ? matches : active.models.map((model) => ({ brand: active, model }));

  return (
    <section className={styles.checker} aria-labelledby="models-title">
      <h2 id="models-title" className="visually-hidden">
        {t.models}
      </h2>

      <div className={styles.toolbar}>
        <div className={styles.brands} role="group" aria-label={t.brand}>
          {DEVICE_BRANDS.map((b) => (
            <button
              key={b.id}
              type="button"
              className={styles.brand}
              aria-pressed={!searching && brand === b.id}
              onClick={() => {
                setBrand(b.id);
                setQuery("");
              }}
            >
              {brandName(b, labels)}
            </button>
          ))}
        </div>

        <div className={styles.search}>
          <Search className={styles.searchIcon} />
          <label htmlFor="model-search" className="visually-hidden">
            {t.search}
          </label>
          <input
            id="model-search"
            type="search"
            className={styles.searchInput}
            placeholder={t.search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
      </div>

      <p className="visually-hidden" aria-live="polite">
        {format(t.listed, { count: items.length })}
      </p>

      {items.length === 0 ? (
        <p className={styles.empty}>
          {format(t.empty, { query })}
        </p>
      ) : (
        <ul className={styles.models}>
          {items.map(({ brand: maker, model }) => (
            <li key={`${maker.id}-${model}`} className={styles.model}>
              <span className={styles.check} aria-hidden="true">
                <Check />
              </span>
              <span>
                {searching && <small>{brandName(maker, labels)}</small>}
                {modelName(model, labels)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {!searching && <p className={styles.note}>{labels.notes[active.id]}</p>}
    </section>
  );
}
