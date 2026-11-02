import { beforeEach, describe, expect, it } from "vitest";
import { createRepositories } from "../src/repositories/index.ts";
import { resetDb, testDb } from "./support/db.ts";
import { createCountry, createOrder, createPlan, createUser } from "./support/fixtures.ts";

const db = testDb();
const repos = createRepositories(db);

beforeEach(() => resetDb(db));

describe("orders.transition", () => {
  it("moves only from an allowed status, so a second concurrent transition is a no-op", async () => {
    const plan = await createPlan(db);
    const order = await createOrder(db, { planId: plan.id });

    const [first, second] = await Promise.all([
      repos.orders.transition(order.id, ["PENDING"], "PAID", { paidAt: new Date() }),
      repos.orders.transition(order.id, ["PENDING"], "PAID", { paidAt: new Date() }),
    ]);

    expect([first, second].sort()).toEqual([false, true]);
    expect((await repos.orders.findById(order.id))?.status).toBe("PAID");
  });
});

describe("orders pagination", () => {
  it("walks every order exactly once using the cursor", async () => {
    const plan = await createPlan(db);
    const user = await createUser(db);
    for (let i = 0; i < 5; i++) await createOrder(db, { planId: plan.id, userId: user.id });

    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await repos.orders.listForUser(user.id, { limit: 2, cursor });
      seen.push(...page.items.map((order) => order.id));
      cursor = page.meta.nextCursor ?? undefined;
    } while (cursor);

    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5);
  });
});

describe("orders.attachGuestOrders", () => {
  it("attaches unowned orders with the same email (case-insensitive) and leaves others alone", async () => {
    const plan = await createPlan(db);
    const user = await createUser(db, { email: "traveller@example.com" });
    const other = await createUser(db);
    const guest = await createOrder(db, { planId: plan.id, email: "Traveller@Example.com" });
    const owned = await createOrder(db, {
      planId: plan.id,
      email: "traveller@example.com",
      userId: other.id,
    });

    const attached = await repos.orders.attachGuestOrders(user.id, "traveller@example.com");

    expect(attached).toEqual([guest.id]);
    expect((await repos.orders.findById(owned.id))?.userId).toBe(other.id);
  });
});

describe("webhookEvents.record", () => {
  it("reports a repeated delivery as not new", async () => {
    const input = { source: "STRIPE" as const, externalId: "evt_1", type: "x", payload: {} };
    const first = await repos.webhookEvents.record(input);
    const again = await repos.webhookEvents.record(input);

    expect(first.isNew).toBe(true);
    expect(again.isNew).toBe(false);
    expect(again.event.id).toBe(first.event.id);
  });

  it("works inside a transaction without aborting it", async () => {
    const input = { source: "STRIPE" as const, externalId: "evt_2", type: "x", payload: {} };
    await repos.webhookEvents.record(input);

    const result = await db.$transaction(async (tx) => {
      const recorded = await repos.webhookEvents.record(input, tx);
      return { recorded, count: await tx.webhookEvent.count() };
    });

    expect(result.recorded.isNew).toBe(false);
    expect(result.count).toBe(1);
  });
});

describe("coupons.redeem", () => {
  it("never exceeds maxRedemptions, even under concurrency", async () => {
    const coupon = await repos.coupons.create({ code: "once", percentOff: 10, maxRedemptions: 1 });

    const results = await Promise.all([
      repos.coupons.redeem(coupon.id),
      repos.coupons.redeem(coupon.id),
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await repos.coupons.findByCode("ONCE"))?.timesRedeemed).toBe(1);
  });
});

describe("catalogue.findActiveCountryBySlug", () => {
  it("returns only active plans, ordered by sortOrder", async () => {
    const country = await createCountry(db, { slug: "kosovo" });
    await createPlan(db, { countryIds: [country.id], overrides: { sortOrder: 2, name: "B" } });
    await createPlan(db, { countryIds: [country.id], overrides: { sortOrder: 1, name: "A" } });
    await createPlan(db, { countryIds: [country.id], overrides: { isActive: false, name: "Off" } });

    const found = await repos.catalogue.findActiveCountryBySlug("kosovo");

    expect(found?.plans.map(({ plan }) => plan.name)).toEqual(["A", "B"]);
  });
});
