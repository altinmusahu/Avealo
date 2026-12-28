import { describe, expect, it } from "vitest";
import { CATALOGUE, findEntry, type PlanOption } from "@/lib/catalogue";
import { lowestUnlimitedPrice, unlimitedPlans } from "@/lib/unlimited-plans";

const plan = (id: string, dataGb: number | null, validityDays: number | null, price: string, kind: "data" | "number" = "data"): PlanOption => ({
  id,
  dataGb,
  validityDays,
  price,
  details: { name: id, kind, networks: {}, hotspot: null, fairUse: null, terms: [] },
});

describe("homepage unlimited plans", () => {
  const plans: Record<string, PlanOption[] | null> = {
    italy: [plan("it-5gb", 5, 7, "1.00"), plan("it-7", null, 7, "10.59"), plan("it-1", null, 1, "1.84")],
    france: [plan("fr-7-calls", null, 7, "12.00", "number"), plan("fr-7", null, 7, "9.00"), plan("fr-ever", null, null, "0.50")],
    turkey: [plan("tr-10gb", 10, 30, "9.00")],
    spain: null,
  };
  const load = () => unlimitedPlans(CATALOGUE, async (entry) => plans[entry.slug] ?? null);

  it("lists only unlimited data, the cheapest per destination and length, shortest trip first", async () => {
    const groups = await load();
    expect(groups.map(({ days, offers }) => [days, offers.map((offer) => offer.planId)])).toEqual([
      [1, ["it-1"]],
      [7, ["it-7", "fr-7"]],
    ]);
    expect(groups[1].offers[0]).toMatchObject({ slug: "italy", priceMinor: 1059, includesCalls: false });
    expect(lowestUnlimitedPrice(groups)).toBe(184);
  });

  it("is empty when nothing unlimited is on sale", async () => {
    const groups = await unlimitedPlans([findEntry("turkey")!], async () => plans.turkey);
    expect(groups).toEqual([]);
    expect(lowestUnlimitedPrice(groups)).toBeNull();
  });
});
