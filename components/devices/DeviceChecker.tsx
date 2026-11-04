"use client";

import { useMemo, useState } from "react";
import { Check, Search } from "@/components/ui/icons";
import { DEVICE_BRANDS, type BrandId } from "@/lib/devices";
import styles from "@/styles/devices/devices.module.css";

const fold = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function DeviceChecker() {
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
        .map((model) => ({ brand: b.label, model })),
    );
  }, [query]);

  const items = searching ? matches : active.models.map((model) => ({ brand: active.label, model }));

  return (
    <section className={styles.checker} aria-labelledby="models-title">
      <h2 id="models-title" className="visually-hidden">
        Compatible models
      </h2>

      <div className={styles.toolbar}>
        <div className={styles.brands} role="group" aria-label="Brand">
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
              {b.label}
            </button>
          ))}
        </div>

        <div className={styles.search}>
          <Search className={styles.searchIcon} />
          <label htmlFor="model-search" className="visually-hidden">
            Search your model
          </label>
          <input
            id="model-search"
            type="search"
            className={styles.searchInput}
            placeholder="Search your model"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
      </div>

      <p className="visually-hidden" aria-live="polite">
        {items.length} models listed
      </p>

      {items.length === 0 ? (
        <p className={styles.empty}>
          We can’t find “{query}” in our list. Try the *#06# check above — if your phone shows an EID, it supports
          eSIM.
        </p>
      ) : (
        <ul className={styles.models}>
          {items.map(({ brand: label, model }) => (
            <li key={`${label}-${model}`} className={styles.model}>
              <span className={styles.check} aria-hidden="true">
                <Check />
              </span>
              <span>
                {searching && <small>{label}</small>}
                {model}
              </span>
            </li>
          ))}
        </ul>
      )}

      {!searching && <p className={styles.note}>{active.note}</p>}
    </section>
  );
}
