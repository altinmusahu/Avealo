import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { AdminFulfilmentService } from "@/server/modules/admin/fulfilment.service";
import { AdminOrdersService } from "@/server/modules/admin/orders.service";
import { db, HOUR, MINUTE, openShop, type Shop } from "./shop";

let shop: Shop;
beforeEach(async () => {
  shop = await openShop();
});
afterAll(() => db.$disconnect());

const noAnswer = () => {
  throw new Error("socket hang up");
};

describe("payment", () => {
  it("queues one purchase however often the payment is confirmed", async () => {
    const order = await shop.pendingOrder();
    await Promise.all(Array.from({ length: 6 }, () => shop.checkout.confirmPayment(order.id)));
    await shop.checkout.confirmPayment(order.id);
    expect(await db.fulfilment.count()).toBe(1);
    expect(await db.payment.count()).toBe(1);
    while (await shop.engine.submitNext());
    expect(shop.keepgo.charges).toHaveLength(1);
  });

  it("buys nothing for an order that isn't paid", async () => {
    await shop.pendingOrder();
    expect(await shop.engine.submitNext()).toBe(false);
    expect(shop.keepgo.charges).toHaveLength(0);
  });

  it("marks an order for a plan of the previous supplier as failed instead of losing it", async () => {
    const plan = await db.plan.create({
      data: { slug: "old", tier: "WEEKEND", coverage: "COUNTRY", dataMb: 1024, validityDays: 7, providerId: "keepgo", providerPackageCode: "old", costMinor: 1 },
    });
    const order = await shop.paidOrder({ planId: plan.id });
    expect(await db.fulfilment.count()).toBe(0);
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("FAILED");
  });
});

describe("buying", () => {
  it("saves the eSIM, completes the order and emails the QR code", async () => {
    const order = await shop.paidOrder();
    await shop.engine.submitNext();
    const saved = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { items: { include: { esim: true, fulfilment: true } } } });
    expect(saved.status).toBe("FULFILLED");
    expect(saved.items[0].esim).toMatchObject({ iccid: shop.keepgo.lines[0].iccid, lpaString: shop.keepgo.lines[0].lpa, status: "READY" });
    expect(saved.items[0].fulfilment).toMatchObject({ status: "FULFILLED", transactionId: shop.keepgo.transactions[0].id });

    await shop.delivery.sendDue();
    await shop.delivery.sendDue();
    const [mail, ...rest] = shop.mails;
    expect(rest).toHaveLength(0);
    expect(mail.attachments?.some((file) => file.contentId === "esim-qr-1")).toBe(true);
    // The code may be in the text, never in a link.
    expect(mail.html).not.toMatch(/(?:href|src)="[^"]*LPA/);
  });

  it("sends the request once when two workers race", async () => {
    await shop.paidOrder();
    const workers = Array.from({ length: 5 }, () => shop.worker());
    await Promise.all(workers.map((worker) => worker.submitNext()));
    await Promise.all(workers.map((worker) => worker.submitNext()));
    expect(shop.keepgo.charges).toHaveLength(1);
    expect(await db.esim.count()).toBe(1);
  });

  it("doesn't take HTTP 200 without ack for a success", async () => {
    const order = await shop.paidOrder();
    shop.keepgo.faults.push(() => ({ status: 200, body: { ack: "fail", reason: "Something went wrong" } }));
    await shop.engine.submitNext();
    expect(await shop.status(order.id)).toBe("UNKNOWN");
    expect(await db.esim.count()).toBe(0);
  });

  it("keeps the line and asks again when the activation code is missing", async () => {
    const order = await shop.paidOrder();
    shop.keepgo.faults.push((carryOut) => {
      const answer = carryOut();
      shop.keepgo.lines[0].lpa = null;
      return { ...answer, body: { ...(answer.body as object), sim_card: { iccid: shop.keepgo.lines[0].iccid, lpa_code: null } } };
    });
    await shop.engine.submitNext();
    expect(await shop.status(order.id)).toBe("PROCESSING");
    shop.keepgo.lines[0].lpa = "LPA:1$smdp.test$LATE";
    shop.wait(MINUTE);
    await shop.engine.pollProcessing();
    expect(await shop.status(order.id)).toBe("FULFILLED");
    expect(shop.keepgo.charges).toHaveLength(1);
  });

  it("never buys again because an email failed", async () => {
    const order = await shop.paidOrder();
    await shop.engine.submitNext();
    shop.mailer.failing = true;
    await shop.delivery.sendDue();
    expect(await shop.status(order.id)).toBe("FULFILLED");
    expect((await shop.purchase(order.id)).emailSentAt).toBeNull();
    shop.mailer.failing = false;
    await db.fulfilment.updateMany({ data: { emailNextAt: new Date(0) } });
    await shop.delivery.sendDue();
    expect(shop.mails).toHaveLength(1);
    while (await shop.engine.submitNext());
    expect(shop.keepgo.charges).toHaveLength(1);
  });
});

describe("unclear outcomes", () => {
  it("adopts the line when Keepgo carried out a request that timed out", async () => {
    const order = await shop.paidOrder();
    shop.keepgo.faults.push((carryOut) => {
      carryOut();
      return noAnswer();
    });
    await shop.engine.submitNext();
    expect(await shop.status(order.id)).toBe("UNKNOWN");
    expect(await shop.engine.submitNext()).toBe(false);
    shop.wait(3 * MINUTE);
    await shop.engine.resolveUnknown();
    expect(await shop.status(order.id)).toBe("FULFILLED");
    expect(await db.esim.count()).toBe(1);
    expect(shop.keepgo.charges).toHaveLength(1);
  });

  it("repeats the identical request once when nothing was bought, then asks a person", async () => {
    const order = await shop.paidOrder();
    shop.keepgo.faults.push(noAnswer, noAnswer);
    await shop.engine.submitNext();
    shop.wait(3 * MINUTE);
    await shop.engine.resolveUnknown();
    expect(shop.keepgo.charges).toHaveLength(1); // Too early to be sure.
    shop.wait(10 * MINUTE);
    await shop.engine.resolveUnknown();
    await shop.engine.submitNext();
    const [first, second] = shop.keepgo.charges;
    expect(second).toEqual(first);
    for (let round = 0; round < 8; round++) {
      shop.wait(HOUR);
      await shop.engine.resolveUnknown();
      await shop.engine.submitNext();
    }
    expect(shop.keepgo.charges).toHaveLength(2);
    expect(await shop.status(order.id)).toBe("NEEDS_REVIEW");
  });

  it("doesn't repeat a request once Keepgo has forgotten its key", async () => {
    const order = await shop.paidOrder();
    shop.keepgo.faults.push(noAnswer);
    await shop.engine.submitNext();
    shop.wait(25 * HOUR);
    await shop.engine.resolveUnknown();
    expect(await shop.status(order.id)).toBe("NEEDS_REVIEW");
    expect(shop.keepgo.charges).toHaveLength(1);
  });

  it("doesn't repeat a request while an unexplained charge exists", async () => {
    const order = await shop.paidOrder();
    shop.keepgo.faults.push(() => {
      shop.keepgo.transactions.push({ id: "TX_mystery", at: new Date() });
      return noAnswer();
    });
    await shop.engine.submitNext();
    for (let round = 0; round < 10; round++) {
      shop.wait(HOUR);
      await shop.engine.resolveUnknown();
      await shop.engine.submitNext();
    }
    expect(await shop.status(order.id)).toBe("NEEDS_REVIEW");
    expect(shop.keepgo.charges).toHaveLength(1);
  });

  it("leaves it to a person when two orders could own the same line", async () => {
    const orders = [await shop.paidOrder(), await shop.paidOrder()];
    shop.keepgo.faults.push((carryOut) => {
      carryOut();
      return noAnswer();
    }, noAnswer);
    await shop.engine.submitNext();
    await shop.engine.submitNext();
    for (let round = 0; round < 20; round++) {
      shop.wait(HOUR);
      await shop.engine.resolveUnknown();
      await shop.engine.submitNext();
    }
    expect(await Promise.all(orders.map((order) => shop.status(order.id)))).toEqual(["NEEDS_REVIEW", "NEEDS_REVIEW"]);
    expect(shop.keepgo.charges).toHaveLength(2);
  });

  it("treats a purchase cut off by a crash as unclear, not as new", async () => {
    const order = await shop.paidOrder();
    const line = shop.keepgo.addLine();
    await db.fulfilment.updateMany({
      data: { status: "SUBMITTING", firstSentAt: new Date(), lastSentAt: new Date(), endpoint: "/line/create", body: {} },
    });
    expect(await shop.engine.submitNext()).toBe(false);
    expect(await shop.status(order.id)).toBe("SUBMITTING");
    shop.wait(6 * MINUTE);
    await shop.engine.submitNext();
    await shop.engine.resolveUnknown();
    expect((await db.esim.findFirstOrThrow()).iccid).toBe(line.iccid);
    expect(shop.keepgo.charges).toHaveLength(0);
  });
});

describe("refusals", () => {
  it("waits as long as Keepgo asks on a rate limit", async () => {
    const order = await shop.paidOrder();
    shop.keepgo.faults.push(() => ({ status: 429, body: { message: "slow down", code: "rate_limited" }, headers: { "retry-after": "90" } }));
    await shop.engine.submitNext();
    expect(await shop.status(order.id)).toBe("PENDING");
    expect(await shop.engine.submitNext()).toBe(false);
    shop.wait(2 * MINUTE);
    await shop.engine.submitNext();
    expect(await shop.status(order.id)).toBe("FULFILLED");
    expect(shop.keepgo.charges[0].key).toBe(shop.keepgo.charges[1].key);
  });

  it.each([
    [409, "idempotency_conflict", "UNKNOWN"],
    [422, "idempotency_key_mismatch", "UNKNOWN"],
    [500, "internal_error", "UNKNOWN"],
    [422, "validation_failed", "NEEDS_REVIEW"],
    [403, "account_suspended", "PENDING"],
  ])("answers HTTP %i %s with %s", async (status, code, expected) => {
    const order = await shop.paidOrder();
    shop.keepgo.faults.push(() => ({ status, body: { message: "no", code } }));
    await shop.engine.submitNext();
    expect(await shop.status(order.id)).toBe(expected);
    expect(shop.keepgo.lines).toHaveLength(0);
  });

  it("waits for the balance, tells the team once, and goes on after a top-up", async () => {
    const orders = [await shop.paidOrder(), await shop.paidOrder()];
    shop.keepgo.balance = 0.5;
    while (await shop.engine.submitNext());
    expect(shop.keepgo.charges).toHaveLength(0);
    expect(await shop.status(orders[0].id)).toBe("AWAITING_BALANCE");
    expect(shop.mails.filter((mail) => /balance/.test(mail.subject))).toHaveLength(1);

    shop.wait(2 * MINUTE);
    shop.keepgo.balance = 1; // Enough for one.
    await shop.engine.resumeBalance();
    while (await shop.engine.submitNext());
    expect(await Promise.all(orders.map((order) => shop.status(order.id)))).toEqual(["FULFILLED", "AWAITING_BALANCE"]);
  });

  it("checks Keepgo first when the balance error left the outcome open", async () => {
    const order = await shop.paidOrder();
    shop.keepgo.faults.push((carryOut) => {
      carryOut();
      return { status: 400, body: { ack: "fail", reason: "Payment failed", code: "payment_failed" } };
    });
    await shop.engine.submitNext();
    expect(await shop.status(order.id)).toBe("AWAITING_BALANCE");
    shop.wait(2 * MINUTE);
    await shop.engine.resumeBalance();
    expect(await shop.status(order.id)).toBe("UNKNOWN");
    await shop.engine.resolveUnknown();
    expect(await shop.status(order.id)).toBe("FULFILLED");
    expect(shop.keepgo.charges).toHaveLength(1);
  });

  it("does nothing while purchases are switched off", async () => {
    await shop.paidOrder();
    const { KeepgoClient } = await import("@/server/modules/keepgo/client");
    const { FulfilmentEngine } = await import("@/server/modules/fulfilment/engine");
    const off = new KeepgoClient({ baseUrl: "https://keepgo.test", apiKey: "a", accessToken: "b", webhookSecrets: [], purchasesEnabled: false }, () => {
      throw new Error("no call expected");
    });
    expect(await new FulfilmentEngine(db, off, shop.alerts).submitNext()).toBe(false);
    expect(() => off.createLine({}, "key")).toThrow(/switched off/);
  });
});

describe("asynchronous orders", () => {
  beforeEach(() => db.bundle.updateMany({ data: { isAsync: true } }));
  const order = async () => {
    const placed = await shop.paidOrder();
    await shop.engine.submitNext();
    return { placed, remote: [...shop.keepgo.asyncOrders.values()][0] };
  };

  it("delivers when Keepgo has finished, however long it takes", async () => {
    const { placed, remote } = await order();
    for (let day = 0; day < 5; day++) {
      shop.wait(24 * HOUR);
      await shop.engine.pollProcessing();
    }
    expect(await shop.status(placed.id)).toBe("PROCESSING");
    remote.status = "completed";
    remote.iccid = shop.keepgo.addLine().iccid;
    shop.wait(HOUR);
    await shop.engine.pollProcessing();
    expect(await shop.status(placed.id)).toBe("FULFILLED");
    expect(shop.keepgo.charges).toHaveLength(1);
  });

  it("hands a failed order to a person and never orders it again", async () => {
    const { placed, remote } = await order();
    remote.status = "failed";
    remote.reason = "Out of stock";
    for (let round = 0; round < 10; round++) {
      shop.wait(7 * HOUR);
      await shop.engine.pollProcessing();
      await shop.engine.resolveUnknown();
      await shop.engine.submitNext();
    }
    expect(await shop.purchase(placed.id)).toMatchObject({ status: "NEEDS_REVIEW", lastError: "Out of stock", uncertain: true });
    expect(shop.keepgo.charges).toHaveLength(1);
    // The customer isn't told it failed: a person decides first.
    expect((await db.order.findUniqueOrThrow({ where: { id: placed.id } })).status).toBe("PAID");
  });

  it("switches to the asynchronous endpoint with the same key when Keepgo asks for it", async () => {
    await db.bundle.updateMany({ data: { isAsync: false } });
    const placed = await shop.paidOrder();
    shop.keepgo.faults.push(() => ({ status: 400, body: { ack: "fail", reason: "use async", code: "async_order_required" } }));
    while (await shop.engine.submitNext());
    expect(shop.keepgo.charges.map((call) => call.path)).toEqual(["/line/create", "/line/create_async"]);
    expect(new Set(shop.keepgo.charges.map((call) => call.key)).size).toBe(1);
    expect(await shop.status(placed.id)).toBe("PROCESSING");
  });
});

describe("top-ups", () => {
  it("adds data to the customer's eSIM once, and finds it again after a timeout", async () => {
    await shop.paidOrder();
    await shop.engine.submitNext();
    const esim = await db.esim.findFirstOrThrow();
    shop.keepgo.lines[0].packages[0].at = new Date(Date.now() - HOUR);
    await db.fulfilment.updateMany({ data: { dataBundleId: shop.keepgo.lines[0].packages[0].id } });

    const topUp = await shop.paidOrder({ targetEsimId: esim.id });
    shop.keepgo.faults.push((carryOut) => {
      carryOut();
      return noAnswer();
    });
    await shop.engine.submitNext();
    shop.wait(3 * MINUTE);
    await shop.engine.resolveUnknown();
    expect(await shop.status(topUp.id)).toBe("FULFILLED");
    expect(await db.esim.count()).toBe(1);
    expect((await db.esim.findUniqueOrThrow({ where: { id: esim.id } })).dataTotalMb).toBe(2048);
    expect(shop.keepgo.charges.map((call) => call.path)).toEqual(["/line/create", `/line/${esim.iccid}/refill`]);
  });
});

describe("admin decisions", () => {
  const admin = () => new AdminFulfilmentService(db, shop.keepgo.client, shop.engine);

  it("retries with the same key, and only orders again with a new one when told to", async () => {
    const order = await shop.paidOrder();
    shop.keepgo.faults.push(() => ({ status: 422, body: { message: "bad", code: "validation_failed" } }));
    await shop.engine.submitNext();
    const { id } = await shop.purchase(order.id);
    await admin().act(id, { action: "retry" });
    shop.keepgo.faults.push(() => ({ status: 422, body: { message: "bad", code: "validation_failed" } }));
    await shop.engine.submitNext();
    await admin().act(id, { action: "order-again" });
    await shop.engine.submitNext();
    const keys = shop.keepgo.charges.map((call) => call.key);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
    expect(await shop.status(order.id)).toBe("FULFILLED");
  });

  it("doesn't offer a plain retry when the first purchase may have gone through", async () => {
    const order = await shop.paidOrder();
    shop.keepgo.faults.push(noAnswer);
    await shop.engine.submitNext();
    shop.wait(25 * HOUR);
    await shop.engine.resolveUnknown();
    const { id } = await shop.purchase(order.id);
    await expect(admin().act(id, { action: "retry" })).rejects.toThrow(/isn’t possible/);
  });

  it("attaches a line Keepgo already issued, but not one of another bundle or order", async () => {
    const order = await shop.paidOrder();
    await db.fulfilment.updateMany({ data: { status: "NEEDS_REVIEW", uncertain: true } });
    const { id } = await shop.purchase(order.id);
    const other = shop.keepgo.addLine({ bundleId: 2 });
    await expect(admin().act(id, { action: "attach", iccid: other.iccid })).rejects.toThrow(/doesn’t match/);
    await admin().act(id, { action: "attach", iccid: shop.keepgo.addLine().iccid });
    expect(await shop.status(order.id)).toBe("FULFILLED");
    expect(shop.keepgo.charges).toHaveLength(0);
  });

  it("buys nothing after a refund, and goes on if the refund fails", async () => {
    const order = await shop.paidOrder();
    const paysera = {
      fail: true,
      async refund() {
        if (this.fail) throw new Error("Paysera is down");
        return { refund_id: "r1", status: "completed" };
      },
    };
    const service = new AdminOrdersService(db, paysera as never, shop.mailer);
    const refund = () => service.refund(order.id, { amountMinor: 120, reason: "requested_by_customer" });
    await expect(refund()).rejects.toThrow("Paysera is down");
    expect(await shop.status(order.id)).toBe("PENDING");
    paysera.fail = false;
    await refund();
    expect(await shop.status(order.id)).toBe("REFUNDED");
    expect(await shop.engine.submitNext()).toBe(false);
    expect(shop.keepgo.charges).toHaveLength(0);
  });
});
