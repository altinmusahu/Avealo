"use client";

import { createContext, use, useState } from "react";
import type { CatalogueEntry, PlanOption } from "@/lib/catalogue";

type PlanSelection = {
  entry: CatalogueEntry;
  options: PlanOption[];
  selected: PlanOption | undefined;
  /** The plans couldn't be loaded, as opposed to there being none. */
  failed: boolean;
  selectPlan: (id: string) => void;
};

const Context = createContext<PlanSelection | null>(null);

export function usePlanSelection() {
  const value = use(Context);
  if (!value) throw new Error("usePlanSelection must be used inside <PlanSelectionProvider>");
  return value;
}

/** A sensible first choice: 5 GB for 30 days, or the nearest thing to it. */
function defaultPlan(options: PlanOption[]) {
  const data = options.filter((option) => option.details?.kind === "data");
  return (
    data.find((option) => option.dataGb === 5 && option.validityDays === 30) ??
    data.find((option) => option.dataGb === 5) ??
    data.find((option) => (option.dataGb ?? 0) >= 1) ??
    options[0]
  );
}

/**
 * Holds the chosen plan, so the plan card and the "Plan details" tab further
 * down the page always agree. `plans` is null when they couldn't be loaded.
 */
export function PlanSelectionProvider({
  entry,
  plans,
  initialPlanId,
  children,
}: {
  entry: CatalogueEntry;
  plans: PlanOption[] | null;
  initialPlanId?: string;
  children: React.ReactNode;
}) {
  const [selectedId, setSelectedId] = useState(initialPlanId);
  const options = plans ?? [];
  const selected = options.find((option) => option.id === selectedId) ?? defaultPlan(options);

  return (
    <Context value={{ entry, options, selected, failed: plans === null, selectPlan: setSelectedId }}>{children}</Context>
  );
}
