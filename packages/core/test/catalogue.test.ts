import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "../src/errors.ts";
import { fromPrices } from "../src/services/catalogue-service.ts";
import { testContainer } from "./support/container.ts";
import { resetDb, testDb } from "./support/db.ts";
import { createCountry, createPlan, createProvider } from "./support/fixtures.ts";

const db = testDb();
const { services } = testContainer(db);
const catalogue = services.catalogue;

beforeEach(() => resetDb(db));

describe("fromPrices", () => {
  it("keeps the lowest amount per currency", () => {
    expect(
      fromPrices([
        { currency: "EUR", amountMinor: 1690 },
        { currency: "EUR", amountMinor: 790 },
        { currency: "CHF", amountMinor: 990 },
      ]),
    ).toEqual({ EUR: 790, CHF: 990 });
  });
});

describe("public catalogue", () => {
  it("lists active countries with their cheapest active plan per currency", async () => {
    const region = await db.region.create({ data: { slug: "balkans", name: "Balkans" } });
    const kosovo = await createCountry(db, { slug: "kosovo", name: "Kosovo", regionId: region.id });
    await createCountry(db, { slug: "hidden", isActive: false });
    await createPlan(db, { countryIds: [kosovo.id], prices: { EUR: 1690, CHF: 1590 } });
    await createPlan(db, { countryIds: [kosovo.id], prices: { EUR: 790 } });
    await createPlan(db, {
      countryIds: [kosovo.id],
      prices: { EUR: 100 },
      overrides: { isActive: false },
    });
    await createPlan(db, {
      countryIds: [kosovo.id],
      prices: { EUR: 2500 },
      overrides: { coverage: "REGIONAL" },
    });

    const destinations = await catalogue.listDestinations();

    expect(destinations.countries.map((c) => c.slug)).toEqual(["kosovo"]);
    expect(destinations.countries[0]?.fromPrices).toEqual({ EUR: 790, CHF: 1590 });
    expect(destinations.countries[0]?.region).toEqual({ slug: "balkans", name: "Balkans" });
    expect(destinations.regions).toEqual([
      { slug: "balkans", name: "Balkans", countryCount: 1, fromPrices: { EUR: 2500 } },
    ]);
  });

  it("returns a destination with only active, priced plans", async () => {
    const country = await createCountry(db, { slug: "japan" });
    await createPlan(db, { countryIds: [country.id], overrides: { name: "Priced" } });
    await createPlan(db, { countryIds: [country.id], prices: {}, overrides: { name: "Unpriced" } });

    const detail = await catalogue.getDestination("japan");

    expect(detail.plans.map((plan) => plan.name)).toEqual(["Priced"]);
    expect(detail.plans[0]).not.toHaveProperty("costMinor");
  });

  it("404s for unknown destinations and inactive plans", async () => {
    const plan = await createPlan(db, { overrides: { isActive: false } });
    await expect(catalogue.getDestination("atlantis")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(catalogue.getPlan(plan.id)).rejects.toBeInstanceOf(AppError);
  });
});

describe("admin catalogue", () => {
  it("creates a plan on the active provider with prices", async () => {
    await createProvider(db, "mock");
    const country = await createCountry(db);

    const plan = await catalogue.createPlan({
      slug: "test-5gb-7d",
      name: "Test 5 GB",
      tier: "WEEKEND",
      coverage: "COUNTRY",
      dataMb: 5120,
      validityDays: 7,
      providerPackageCode: "PKG-5",
      costMinor: 300,
      costCurrency: "EUR",
      countryIds: [country.id],
      prices: [{ currency: "CHF", amountMinor: 890 }],
    });

    expect(plan.prices).toEqual([{ currency: "CHF", amountMinor: 890 }]);
    expect(plan.countries.map((c) => c.id)).toEqual([country.id]);
    expect(plan.costMinor).toBe(300);
  });

  it("replaces a plan's countries and soft-deletes it", async () => {
    const a = await createCountry(db);
    const b = await createCountry(db);
    const plan = await createPlan(db, { countryIds: [a.id] });

    const updated = await catalogue.updatePlan(plan.id, { countryIds: [b.id] });
    const deactivated = await catalogue.deactivatePlan(plan.id);

    expect(updated.countries.map((c) => c.id)).toEqual([b.id]);
    expect(deactivated.isActive).toBe(false);
  });

  it("refuses to delete a region that still has countries, even inactive ones", async () => {
    const region = await db.region.create({ data: { slug: "asia", name: "Asia" } });
    await createCountry(db, { regionId: region.id, isActive: false });

    await expect(catalogue.deleteRegion(region.id)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("validates the coupon's final state on update", async () => {
    const coupon = await services.coupon.create({ code: "TEN", percentOff: 10 });

    await expect(
      services.coupon.update(coupon.id, { amountOffMinor: 500, currency: "EUR" }),
    ).rejects.toMatchObject({ code: "VALIDATION" });

    const switched = await services.coupon.update(coupon.id, {
      percentOff: null,
      amountOffMinor: 500,
      currency: "EUR",
    });
    expect(switched).toMatchObject({ percentOff: null, amountOffMinor: 500, currency: "EUR" });
  });

  it("rejects duplicate coupon codes", async () => {
    await services.coupon.create({ code: "SUMMER", percentOff: 5 });
    await expect(services.coupon.create({ code: "SUMMER", percentOff: 5 })).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });
});
