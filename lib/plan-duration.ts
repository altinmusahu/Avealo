import { daysLabel, type PlanOption } from "./catalogue";

/** Unlimited data and unlimited validity are different product properties. */
export type PlanDurationKey = `days-${number}` | "no-expiry" | "unlimited";

export type PlanDurationGroup = {
  key: PlanDurationKey;
  label: string;
  options: PlanOption[];
};

export function planDurationKey(option: PlanOption): PlanDurationKey {
  if (option.dataGb === null) return "unlimited";
  return option.validityDays === null ? "no-expiry" : `days-${option.validityDays}`;
}

const englishLabel = (option: PlanOption) => (option.dataGb === null ? "Unlimited data" : daysLabel(option.validityDays));

/** Only show actual durations offered for this destination; never synthesize prices. */
export function groupPlansByDuration(options: readonly PlanOption[], label = englishLabel): PlanDurationGroup[] {
  const groups = new Map<PlanDurationKey, PlanDurationGroup>();
  for (const option of options) {
    const key = planDurationKey(option);
    const group = groups.get(key);
    if (group) {
      group.options.push(option);
    } else {
      groups.set(key, {
        key,
        label: label(option),
        options: [option],
      });
    }
  }

  const rank = (key: PlanDurationKey) =>
    key === "unlimited" ? Number.POSITIVE_INFINITY : key === "no-expiry" ? Number.MAX_SAFE_INTEGER : Number(key.slice(5));
  return [...groups.values()].sort((a, b) => rank(a.key) - rank(b.key));
}

/** Keep a matching data allowance and service type when changing duration, otherwise use the first offered plan. */
export function selectDurationPlan(group: PlanDurationGroup, current?: PlanOption): PlanOption | undefined {
  return (
    group.options.find((option) => option.id === current?.id) ??
    group.options.find((option) => option.dataGb === current?.dataGb && option.details?.kind === current?.details?.kind) ??
    group.options[0]
  );
}
