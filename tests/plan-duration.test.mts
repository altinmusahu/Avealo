// Database-free: node --import tsx --test tests/plan-duration.test.mts
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PlanOption } from "../lib/catalogue";
import { groupPlansByDuration, planDurationKey, selectDurationPlan } from "../lib/plan-duration";

const plan = (id: string, validityDays: number | null, dataGb: number | null = 5, price = "8.90"): PlanOption =>
  ({ id, validityDays, dataGb, price });

test("groups real packages in ascending duration including additional offered days", () => {
  const options = [plan("month", 30), plan("day", 1), plan("three", 3), plan("week", 7), plan("fortnight", 15)];
  const groups = groupPlansByDuration(options);
  assert.deepEqual(groups.map((group) => group.label), ["1 day", "3 days", "7 days", "15 days", "30 days"]);
  assert.deepEqual(groups.flatMap((group) => group.options).map((option) => option.id), ["day", "three", "week", "fortnight", "month"]);
  assert.equal(groups[0].options[0], options[1]);
});

test("unlimited data and no-expiry plans are not conflated", () => {
  const options = [plan("unlimited-week", 7, null), plan("no-expiry", null, 5), plan("week", 7), plan("unlimited-forever", null, null)];
  const groups = groupPlansByDuration(options);
  assert.deepEqual(groups.map((group) => group.label), ["7 days", "No expiry", "Unlimited data"]);
  assert.deepEqual(groups[2].options.map((option) => option.id), ["unlimited-week", "unlimited-forever"]);
  assert.equal(planDurationKey(options[0]), "unlimited");
  assert.equal(planDurationKey(options[1]), "no-expiry");
});

test("does not advertise unavailable durations or invent prices", () => {
  const only = plan("week", 7, 1, "2.45");
  assert.deepEqual(groupPlansByDuration([]), []);
  assert.deepEqual(groupPlansByDuration([only]), [{ key: "days-7", label: "7 days", options: [only] }]);
});

test("duration changes resolve to real purchasable plans while preserving matching allowance", () => {
  const current = plan("current", 30, 5);
  const first = plan("week-small", 7, 1, "2.45");
  const match = plan("week-match", 7, 5, "9.45");
  const [week] = groupPlansByDuration([first, match]);
  assert.equal(selectDurationPlan(week, current), match);
  assert.equal(selectDurationPlan(week, first), first);
  assert.equal(selectDurationPlan(week, plan("unknown", 15, 20)), first);
  assert.equal(selectDurationPlan(week, match)?.price, "9.45");
});
