"use client";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useCurrency } from "@/components/currency/Currency";
import { ArrowRight, Search } from "@/components/ui/icons";
import { DestinationFlag } from "./DestinationFlag";
import {
  destinationSuggestions,
} from "@/lib/destination-presentation";
import { usdMinor, type CatalogueEntry, type PlanKind } from "@/lib/catalogue";
import { categoryPath, esimPath } from "@/lib/routes";
import styles from "@/styles/plans/destination-search.module.css";

/** Placeholder per tab of the hero search card. */
const PLACEHOLDER: Record<PlanKind, string> = {
  country: "Where are you travelling?",
  super: "Which region are you visiting?",
  global: "Search the global eSIM",
};

/** Top suggestions for one plan type, or every type when `kind` is unset. */
function suggestionsFor(query: string, entries: CatalogueEntry[], kind?: PlanKind) {
  if (!kind) return destinationSuggestions(query, entries);
  const ofKind = entries
    .filter((entry) => entry.kind === kind)
    .sort((a, b) => a.rank - b.rank);
  if (!query.trim()) return ofKind.slice(0, 5);
  return destinationSuggestions(query, ofKind);
}

export function DestinationSearch({ entries, kind }: { entries: CatalogueEntry[]; kind?: PlanKind }) {
  const { price } = useCurrency();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const router = useRouter();
  const suggestions = suggestionsFor(query, entries, kind);
  const destination = categoryPath(kind);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) {
        setOpen(false);
        setActive(-1);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return (
    <div
      className={styles.wrap}
      ref={root}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <form
        action={destination}
        className={styles.search}
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const selected = open && active >= 0 ? suggestions[active] : suggestions.find((entry) =>
            query.trim() && [entry.name, entry.slug, entry.code].some((value) => value.toLowerCase() === query.trim().toLowerCase()));
          setOpen(false);
          const search = query.trim() ? `?${new URLSearchParams({ q: query.trim() })}` : "";
          router.push(selected ? esimPath(selected.slug) : destination + search);
        }}
      >
        <Search className={styles.searchIcon} />
        <label htmlFor={id} className="visually-hidden">
          Search a destination
        </label>
        <input
          ref={input}
          id={id}
          name={query.trim() ? "q" : undefined}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-results`}
          aria-activedescendant={
            open && active >= 0 ? `${id}-option-${active}` : undefined
          }
          autoComplete="off"
          placeholder={kind ? PLACEHOLDER[kind] : "Where are you travelling?"}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              const direction = event.key === "ArrowDown" ? 1 : -1;
              setActive((current) =>
                suggestions.length
                  ? current < 0
                    ? direction > 0
                      ? 0
                      : suggestions.length - 1
                    : (current + direction + suggestions.length) %
                      suggestions.length
                  : -1,
              );
            }
            if (event.key === "Escape") {
              event.preventDefault();
              setOpen(false);
              setActive(-1);
            }
          }}
        />
        {query && (
          <button
            className={styles.clear}
            type="button"
            aria-label="Clear destination search"
            onClick={() => {
              setQuery("");
              setActive(-1);
              setOpen(true);
              input.current?.focus();
            }}
          >
            <svg width="19" height="19" viewBox="0 0 20 20" aria-hidden="true">
              <path
                d="m5 5 10 10M15 5 5 15"
                stroke="currentColor"
                strokeWidth="1.6"
              />
            </svg>
          </button>
        )}
        <button className={styles.submit} type="submit">
          Find plans <ArrowRight width={16} height={16} />
        </button>
      </form>
      {open && (
        <div className={styles.dropdown}>
          <ul
            id={`${id}-results`}
            role="listbox"
            aria-label="Destination suggestions"
          >
            {suggestions.map((entry, index) => (
              <li
                key={entry.slug}
                id={`${id}-option-${index}`}
                role="option"
                aria-selected={active === index}
                className={styles.option}
              >
                <Link
                  href={esimPath(entry.slug)}
                  tabIndex={-1}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => setOpen(false)}
                >
                  <DestinationFlag entry={entry} />
                  <span className={styles.text}>
                    <strong>{entry.name}</strong>
                    <small>
                      {entry.kind === "country"
                        ? entry.priceFrom === null ? "Country eSIM plans" : `eSIM plans from ${price(usdMinor(entry.priceFrom))}`
                        : entry.kind === "global"
                          ? "One eSIM, across the world"
                          : "Regional eSIM · multiple countries"}
                    </small>
                  </span>
                  <ArrowRight width={20} height={20} />
                </Link>
              </li>
            ))}
          </ul>
          {!suggestions.length && (
            <p className={styles.empty} role="status">
              No destinations found for “{query}”.
            </p>
          )}
          <Link
            href={`${destination}${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`}
            className={styles.all}
          >
            {kind === "country" ? "Browse country plans" : kind === "super" ? "Browse regional plans" : "View all destinations"}
            <ArrowRight width={17} height={17} />
          </Link>
        </div>
      )}
    </div>
  );
}
