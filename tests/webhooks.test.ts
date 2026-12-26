import { createHmac } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { UsageService } from "@/server/modules/fulfilment/usage";
import { WebhookInbox } from "@/server/modules/fulfilment/webhook-inbox";
import { db, MINUTE, openShop, type Shop } from "./shop";

vi.stubEnv("KEEPGO_WEBHOOK_SECRET", "s3cret");
const { POST } = await import("@/app/api/webhooks/keepgo/route");

let shop: Shop;
let inbox: WebhookInbox;
let iccid: string;
beforeEach(async () => {
  shop = await openShop();
  const usage = new UsageService(db, shop.keepgo.client, shop.delivery);
  inbox = new WebhookInbox(db, { keepgo: (event) => usage.handleEvent(event), paysera: async () => true }, "test");
  await shop.paidOrder({ userId: (await shop.user("buyer@avealo.test")).id });
  await shop.engine.submitNext();
  ({ iccid } = await db.esim.findFirstOrThrow());
});
afterAll(() => db.$disconnect());

const GB = 1024 * 1024;
function send(id: string, event: string, data: object, at = new Date(), secret = "s3cret") {
  const body = JSON.stringify({ id, event, timestamp: at.toISOString(), data });
  const signature = createHmac("sha256", secret).update(body).digest("base64");
  return POST(new Request("https://avealo.test/api/webhooks/keepgo/", { method: "POST", body, headers: { "X-Keepgo-Signature": signature } }));
}
const usage = (remainingKb: number, status = "Active") => ({
  iccid,
  status: "Activated",
  allowed_usage_kb: GB,
  remaining_usage_kb: remainingKb,
  data_bundles: [{ id: 1, status, allowed_usage_kb: GB, remaining_usage_kb: remainingKb, assigned_at: null, expire_at: "2027-01-05 10:00:00" }],
});
const esim = () => db.esim.findFirstOrThrow();

describe("Keepgo webhooks", () => {
  it("stores a valid event once and acts on it in the worker", async () => {
    expect((await send("e1", "simcard.usage.changed", usage(GB / 2))).status).toBe(200);
    expect((await send("e1", "simcard.usage.changed", usage(GB / 2))).status).toBe(200);
    expect(await db.webhookEvent.count()).toBe(1);
    expect((await esim()).dataUsedMb).toBe(0);
    await inbox.process();
    expect(await esim()).toMatchObject({ dataUsedMb: 512, status: "ACTIVE", expiresAt: new Date("2027-01-05T10:00:00Z") });
    expect((await db.webhookEvent.findFirstOrThrow()).status).toBe("PROCESSED");
  });

  it("answers 400 to a bad signature and stores nothing", async () => {
    expect((await send("e1", "simcard.usage.changed", usage(0), new Date(), "wrong")).status).toBe(400);
    expect(await db.webhookEvent.count()).toBe(0);
  });

  it("doesn't let an older event overwrite a newer one", async () => {
    await send("new", "simcard.usage.changed", usage(GB / 4));
    await inbox.process();
    await send("old", "simcard.usage.changed", usage(GB), new Date(Date.now() - 30 * MINUTE));
    await inbox.process();
    expect((await esim()).dataUsedMb).toBe(768);
  });

  it("marks a used-up plan, and ignores lines that aren't ours", async () => {
    await send("e1", "simcard.usage.changed", usage(0, "Finished"));
    await send("e2", "simcard.usage.changed", { ...usage(0), iccid: "8999999999999999999" });
    await inbox.process();
    expect((await esim()).status).toBe("DEPLETED");
    expect((await db.webhookEvent.findFirstOrThrow({ where: { externalId: "e2" } })).status).toBe("IGNORED");
  });

  it("warns about low data once, and again only after a refill", async () => {
    const low = () => shop.mails.filter((mail) => /low on data/.test(mail.subject)).length;
    await send("e1", "simcard.usage.changed", usage(90 * 1024));
    await send("e2", "simcard.usage.low_data", { iccid, remaining_data_mb: 80, remaining_mb_threshold: 100 }, new Date(Date.now() + 1000));
    await inbox.process();
    expect(low()).toBe(1);

    await shop.paidOrder({ targetEsimId: (await esim()).id });
    await shop.engine.submitNext();
    await send("e3", "simcard.usage.changed", usage(50 * 1024), new Date(Date.now() + 2000));
    await inbox.process();
    expect(low()).toBe(2);
  });
});
