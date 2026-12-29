import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { importBundles, repriceAll, type SupplierBundle } from "@/server/modules/catalogue/import";
import { loadDestinations } from "@/server/modules/catalogue/catalogue";
import { costToMinor, pricePlan, retailMinor } from "@/server/modules/catalogue/pricing";
import { planNetworks } from "@/lib/catalogue";
import { readPriceList } from "@/server/modules/catalogue/price-list";
import { publicEntry, publicPlan } from "@/server/modules/catalogue/public";
import { refreshNetworks } from "@/server/modules/catalogue/networks";
import { fromKeepgo } from "@/server/modules/catalogue/sync";
import { KeepgoClient } from "@/server/modules/keepgo/client";
import { bundleSchema } from "@/server/modules/keepgo/schemas";
import { sweepPayments } from "@/server/modules/fulfilment/jobs";
import { getEsim, getEsims, getOrder } from "@/server/modules/orders/account.queries";
import { TopUpService } from "@/server/modules/orders/top-up.service";
import { db, MINUTE, openShop, type Shop } from "./shop";

let shop: Shop;
beforeEach(async () => {
  shop = await openShop();
});
afterAll(() => db.$disconnect());

const bundle = (id: number, costMinor: number, countryCodes = ["FR"]): SupplierBundle => ({
  id,
  name: `Secret supplier name ${id}`,
  bundleType: "Travel",
  isEsim: true,
  isUnlimited: false,
  hasNumber: false,
  countryCodes,
  unknownCountries: [],
  networks: { FR: ["Orange"] },
  privacyIp: null,
  live: { kycRequired: false, blockTier: null, isAsync: false },
  options: [{ dataMb: 5120, supplierMb: 5120, validityDays: 30, voiceMinutes: null, smsCount: null, costMinor }],
});

describe("prices", () => {
  it("adds 20% to the cost, never rounding down", () => {
    expect(retailMinor(100, 2000)).toBe(120);
    expect(retailMinor(55, 2000)).toBe(66);
    expect(retailMinor(101, 2000)).toBe(122);
    expect(costToMinor(1.1)).toBe(110);
    expect(costToMinor(0.555)).toBe(56);
  });

  it("blocks a plan that would lose money after payment fees, unless an admin allows it", () => {
    const rules = { markupBps: 2000, paymentFeeBps: 200, paymentFeeMinor: 25 };
    const plan = { costMinor: 60, priceOverrideMinor: null, allowBelowCost: false, bundle: null };
    expect(pricePlan(plan, rules).saleBlocked).toBe(true);
    expect(pricePlan({ ...plan, allowBelowCost: true }, rules).saleBlocked).toBe(false);
    expect(pricePlan({ ...plan, costMinor: 1000 }, rules)).toEqual({ priceMinor: 1200, saleBlocked: false });
  });
});

describe("catalogue", () => {
  const prices = async () => (await loadDestinations(db)).find(({ entry }) => entry.slug === "france")?.plans.map((plan) => plan.price);

  it("follows Keepgo's costs and takes missing bundles off sale", async () => {
    await importBundles(db, [bundle(1, 100, ["DE"]), bundle(7, 1000)], { complete: true });
    expect(await prices()).toEqual(["12.00"]);
    await importBundles(db, [bundle(1, 100, ["DE"]), bundle(7, 2000)], { complete: true });
    expect(await prices()).toEqual(["24.00"]);
    await importBundles(db, [bundle(1, 100, ["DE"])], { complete: true });
    expect(await prices()).toBeUndefined();
    expect(await db.plan.count({ where: { bundleId: 7 } })).toBe(1); // Kept: orders refer to it.
  });

  it("stays as it is when Keepgo sends nothing", async () => {
    await importBundles(db, [bundle(7, 1000)], { complete: true });
    await expect(importBundles(db, [], { complete: true })).rejects.toThrow(/empty/);
    expect(await prices()).toEqual(["12.00"]);
  });

  it("applies a new markup and keeps an admin's fixed price", async () => {
    await importBundles(db, [bundle(7, 1000)], { complete: true });
    await db.shopSettings.create({ data: { id: "default", markupBps: 5000 } });
    await repriceAll(db);
    expect(await prices()).toEqual(["15.00"]);
    await db.plan.updateMany({ where: { bundleId: 7 }, data: { priceOverrideMinor: 1999 } });
    await repriceAll(db);
    await importBundles(db, [bundle(7, 1100)], { complete: true });
    expect(await prices()).toEqual(["19.99"]);
  });

  it("shows only the cheapest of two bundles with the same plan", async () => {
    await importBundles(db, [bundle(7, 1000), bundle(8, 900)], { complete: true });
    expect(await prices()).toEqual(["10.80"]);
  });

  it("never sells 14-day plans, and keeps those without expiry", async () => {
    const base = bundle(7, 1000);
    const options = [7, 14, 30, null].map((validityDays) => ({ ...base.options[0], validityDays }));
    await importBundles(db, [{ ...base, options }, { ...bundle(8, 1000, ["DE"]), options: [options[1]] }], { complete: true });
    const destinations = await loadDestinations(db);
    expect(destinations.map(({ entry }) => entry.slug)).toEqual(["france"]);
    expect(destinations[0].plans.map((plan) => plan.validityDays)).toEqual([7, 30, null]);
  });

  it("gives each plan its own bundle's networks, not those of other plans for the country", async () => {
    const other = { ...bundle(8, 2000), networks: { FR: ["SFR", "Bouygues"] } };
    other.options = [{ ...other.options[0], dataMb: 10240 }];
    await importBundles(db, [bundle(7, 1000), other], { complete: true });
    const { plans } = (await loadDestinations(db)).find(({ entry }) => entry.slug === "france")!;
    expect(plans.map(planNetworks)).toEqual([["Orange"], ["Bouygues", "SFR"]]);
    expect(plans.map((plan) => publicPlan(plan).networks)).toEqual([["Orange"], ["Bouygues", "SFR"]]);
  });

  it("shows the price list's networks on regional plans too", async () => {
    const csv = [
      "Bundle family,Countries,Type,Price (USD),Data,Validity,Per GB (USD),Networks,IP location,SMS,Bundle ID",
      'Volans,"Canada; Mexico; United States",Standard,12.94,5 GB,30 days,2.59,"AT&T; Bell; Movistar",United Kingdom,,226',
    ].join("\n");
    await importBundles(db, readPriceList(csv), { complete: true });
    const { plans } = (await loadDestinations(db)).find(({ entry }) => entry.slug === "north-america")!;
    expect(planNetworks(plans[0])).toEqual(["AT&T", "Bell", "Movistar"]);
  });

  it("keeps the networks through a sync, since Keepgo's list leaves them out", async () => {
    await importBundles(db, [bundle(7, 1000)], { complete: true });
    const listed = bundleSchema.parse({ id: 7, name: "Vela", coverage: ["France"], refills: [{ title: "5 GB", amount_mb: 5120, amount_days: 30, price_usd: 11 }] });
    await importBundles(db, [fromKeepgo(listed, false)], { complete: true });
    const { plans } = (await loadDestinations(db)).find(({ entry }) => entry.slug === "france")!;
    expect(plans.map((plan) => [plan.price, planNetworks(plan)])).toEqual([["13.20", ["Orange"]]]);
  });

  it("reads each bundle's networks from its own page, a few at a time", async () => {
    const ids = Array.from({ length: 20 }, (_, index) => 100 + index);
    await importBundles(db, ids.map((id) => ({ ...bundle(id, 1000), networks: null })), { complete: true });
    const asked: string[] = [];
    let status = 200;
    const keepgo = new KeepgoClient(
      { baseUrl: "https://keepgo.test", apiKey: "key", accessToken: "token", webhookSecrets: [], purchasesEnabled: false },
      async (url) => {
        const id = String(url).split("/").pop()!;
        asked.push(id);
        if (id === "101") return Response.json({ ack: "fail", code: "bundle_not_found" }, { status: 404 });
        const networks = [{ title: "France", local_networks: ["Orange", "SFR"], flag: "x" }, { title: "Atlantis", local_networks: ["Aqua"] }];
        return Response.json({ ack: "success", bundle: { id: Number(id), networks: id === "102" ? [] : networks } }, { status });
      },
      1,
    );
    const networksOf = async (id: number) => (await db.bundle.findUniqueOrThrow({ where: { id } })).networks;

    const half = await refreshNetworks(db, keepgo, null, 0);
    expect(half).toEqual({ afterId: 114, restUntil: 0 });
    expect(await networksOf(100)).toEqual({ FR: ["Orange", "SFR"], "*": ["Aqua"] });
    expect(await networksOf(119)).toEqual({});
    const done = await refreshNetworks(db, keepgo, half, 0);
    expect(asked).toEqual(ids.map(String));
    expect(await networksOf(119)).toEqual({ FR: ["Orange", "SFR"], "*": ["Aqua"] });
    await refreshNetworks(db, keepgo, done, 1);
    expect(asked).toHaveLength(20);

    status = 401;
    await expect(refreshNetworks(db, keepgo, null, 0)).rejects.toThrow();
    expect(await networksOf(100)).toEqual({ FR: ["Orange", "SFR"], "*": ["Aqua"] });
  });

  it("never carries our cost, the supplier or its bundle names to customers", async () => {
    await importBundles(db, [bundle(7, 1234)], { complete: true });
    const found = (await loadDestinations(db)).find(({ entry }) => entry.slug === "france")!;
    const page = JSON.stringify(found);
    const api = JSON.stringify({ ...publicEntry(found.entry), plans: found.plans.map(publicPlan) });
    for (const payload of [page, api]) expect(payload).not.toMatch(/cost|1234|12\.34|keepgo|Secret supplier|markup|bundle/i);
  });
});

describe("customers", () => {
  async function esimOf(email: string) {
    const user = await shop.user(email);
    const order = await shop.paidOrder({ userId: user.id });
    await shop.engine.submitNext();
    const esim = await db.esim.findFirstOrThrow({ where: { userId: user.id } });
    return { user, order, esim };
  }

  it("can't read, or top up, someone else's eSIM or order", async () => {
    const a = await esimOf("a@avealo.test");
    const b = await esimOf("b@avealo.test");
    const topUps = new TopUpService(db, shop.keepgo.client);

    expect(await getEsim(b.user.id, b.esim.id)).toMatchObject({ lpaString: b.esim.lpaString });
    expect(await getEsim(a.user.id, b.esim.id)).toBeNull();
    expect(await getOrder(a.user.id, b.order.id)).toBeNull();
    expect(JSON.stringify(await getEsims(a.user.id))).not.toContain(b.esim.id);

    const [option] = await topUps.options(b.user.id, b.esim.id);
    expect(option).toMatchObject({ dataMb: 1024, priceMinor: 120 });
    expect(await topUps.options(a.user.id, b.esim.id)).toEqual([]);
    await expect(topUps.product(a.user.id, b.esim.id, option.id)).rejects.toThrow(/not found/i);
    await expect(topUps.product(b.user.id, b.esim.id, "esim-1-99999mb-1d")).rejects.toThrow(/not found/i);
  });

  it("never see what we pay in their eSIMs, orders or top-ups", async () => {
    const { user, order, esim } = await esimOf("a@avealo.test");
    const seen = JSON.stringify([
      await getEsims(user.id),
      await getEsim(user.id, esim.id),
      await getOrder(user.id, order.id),
      await new TopUpService(db, shop.keepgo.client).options(user.id, esim.id),
    ]);
    expect(seen).not.toMatch(/cost|keepgo|provider/i);
  });

  it("can top up with a refill the catalogue doesn't sell, without it appearing there", async () => {
    const { user, esim } = await esimOf("a@avealo.test");
    shop.keepgo.refills = [{ title: "3 GB", amount_mb: 3072, amount_days: 15, price_usd: 2.5, voice_minutes: null, sms_count: null }];
    const topUps = new TopUpService(db, shop.keepgo.client);
    const [option] = await topUps.options(user.id, esim.id);
    const product = await topUps.product(user.id, esim.id, option.id);
    expect(product).toMatchObject({ priceMinor: 300, costMinor: 250, type: "TOP_UP", targetEsimId: esim.id });
    expect(JSON.stringify(await loadDestinations(db))).not.toContain(option.id);
  });

  it("can't top up with 14 days, but can without expiry", async () => {
    const { user, esim } = await esimOf("a@avealo.test");
    const refill = { title: "3 GB", amount_mb: 3072, price_usd: 2.5, voice_minutes: null, sms_count: null };
    shop.keepgo.refills = [7, 14, 0].map((amount_days, index) => ({ ...refill, amount_days, price_usd: 2.5 + index }));
    const topUps = new TopUpService(db, shop.keepgo.client);
    const options = await topUps.options(user.id, esim.id);
    expect(options.map((option) => option.extraDays)).toEqual([7, null]);
    const unsold = options[0].id.replace("-7d", "-14d");
    await expect(topUps.product(user.id, esim.id, unsold)).rejects.toThrow(/not found/i);
  });
});

describe("safety nets", () => {
  it("finds a payment whose webhook never came, and a paid order that wasn't queued", async () => {
    const missed = await shop.pendingOrder();
    const stranded = await shop.pendingOrder();
    await db.order.update({ where: { id: missed.id }, data: { createdAt: new Date(Date.now() - 10 * MINUTE) } });
    await db.order.update({ where: { id: stranded.id }, data: { status: "PAID" } });
    await sweepPayments(db, shop.checkout);
    await sweepPayments(db, shop.checkout);
    expect(await db.fulfilment.count()).toBe(2);
    while (await shop.engine.submitNext());
    expect(shop.keepgo.charges).toHaveLength(2);
  });

  it("closes checkout when no worker is alive", async () => {
    expect(await shop.checkout.available()).toBe(false);
    await db.workerState.create({ data: { key: "heartbeat", lastRunAt: new Date() } });
    expect(await shop.checkout.available()).toBe(true);
    await db.workerState.updateMany({ data: { lastRunAt: new Date(Date.now() - 60 * MINUTE) } });
    expect(await shop.checkout.available()).toBe(false);
  });
});
