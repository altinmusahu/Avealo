"use client";

import { createContext, use, useState } from "react";
import { planOptions, type CatalogueEntry, type PlanOption } from "@/lib/catalogue";

/** One coverage tab on the plan card: the page's own plan, its region, or Global. */
export type PlanScope = { entry: CatalogueEntry; label: string; hint?: string };

type PlanSelection = {
  scopes: PlanScope[];
  current: CatalogueEntry;
  options: PlanOption[];
  selected: PlanOption | undefined;
  /** Provider catalogue preview: suggested retail prices in USD, no checkout. */
  preview: boolean;
  /** `null` when the provider catalogue failed to load. */
  providerPlans: PlanOption[] | null | undefined;
  currency: string | undefined;
  selectScope: (slug: string) => void;
  selectPlan: (id: string) => void;
};

const Context = createContext<PlanSelection | null>(null);

export function usePlanSelection() {
  const value = use(Context);
  if (!value) throw new Error("usePlanSelection must be used inside <PlanSelectionProvider>");
  return value;
}

/**
 * Holds the chosen coverage (local / regional / global) and plan, so the plan
 * card and the "Plan details" tab further down the page always agree.
 */
export function PlanSelectionProvider({
  entry,
  regionalEntry,
  globalEntry,
  initialPlanId,
  providerPlans,
  children,
}: {
  entry: CatalogueEntry;
  regionalEntry: CatalogueEntry | null;
  globalEntry: CatalogueEntry | null;
  initialPlanId?: string;
  providerPlans?: PlanOption[] | null;
  children: React.ReactNode;
}) {
  const preview = providerPlans !== undefined;
  const scopes: PlanScope[] = [
    { entry, label: entry.kind === "country" ? "Local" : entry.name, hint: entry.kind === "country" ? undefined : countries(entry) },
  ];
  if (!preview) {
    for (const extra of [regionalEntry, globalEntry]) {
      if (extra && !scopes.some((scope) => scope.entry.slug === extra.slug)) {
        scopes.push({ entry: extra, label: extra.name, hint: countries(extra) });
      }
    }
  }
  const optionsFor = (scopeEntry: CatalogueEntry) =>
    preview && scopeEntry === entry ? sortPlans(providerPlans ?? []) : planOptions(scopeEntry);

  // A shared or "back to your plan" link can point at a regional option (?plan=balkans-10gb).
  const [currentSlug, setCurrentSlug] = useState(
    () => scopes.find((scope) => optionsFor(scope.entry).some((option) => option.id === initialPlanId))?.entry.slug ?? entry.slug,
  );
  const [selectedId, setSelectedId] = useState(initialPlanId);

  const current = scopes.find((scope) => scope.entry.slug === currentSlug)?.entry ?? entry;
  const options = optionsFor(current);
  const selected =
    options.find((option) => option.id === selectedId) ??
    options.find((option) => option.mostPicked) ??
    options[0];

  const selectScope = (slug: string) => {
    const next = scopes.find((scope) => scope.entry.slug === slug);
    if (!next) return;
    // Keep the same data size when it exists on the other coverage.
    const match = optionsFor(next.entry).find((option) => selected && option.dataGb === selected.dataGb);
    setCurrentSlug(slug);
    setSelectedId(match?.id);
  };

  return (
    <Context
      value={{
        scopes,
        current,
        options,
        selected,
        preview,
        providerPlans,
        currency: preview ? "USD" : undefined,
        selectScope,
        selectPlan: setSelectedId,
      }}
    >
      {children}
    </Context>
  );
}

/** Smallest data first, Unlimited last; shorter validity first within a size. */
const sortPlans = (plans: PlanOption[]) =>
  [...plans].sort(
    (a, b) =>
      (a.dataGb ?? Infinity) - (b.dataGb ?? Infinity) ||
      a.validityDays - b.validityDays ||
      Number(a.price) - Number(b.price),
  );

const countries = (entry: CatalogueEntry) => (entry.countryCount ? `${entry.countryCount} countries` : undefined);

export const planSizeLabel = (dataGb: number | null) => (dataGb === null ? "Unlimited" : `${dataGb} GB`);
export const daysLabel = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;
