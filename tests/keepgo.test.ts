import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { KeepgoClient } from "@/server/modules/keepgo/client";
import { readKeepgoConfig } from "@/server/modules/keepgo/env";
import { maskIccid, redact } from "@/server/modules/keepgo/errors";
import { readKeepgoWebhook, WebhookRejectedError } from "@/server/modules/keepgo/webhook";

const config = { baseUrl: "https://keepgo.test/api/v2", apiKey: "k", accessToken: "t", webhookSecrets: [], purchasesEnabled: true };
const KEY = "550e8400-e29b-41d4-a716-446655440000";

function clientWith(...answers: (Response | Error)[]) {
  const sent: string[] = [];
  const client = new KeepgoClient(
    config,
    async (url) => {
      sent.push(String(url));
      const answer = answers.shift();
      if (!answer) throw new Error("unexpected call");
      if (answer instanceof Error) throw answer;
      return answer;
    },
    1,
  );
  return { client, sent };
}

describe("client", () => {
  it("retries reads, and never a call that spends money", async () => {
    const read = clientWith(new Response("", { status: 503 }), new Error("reset"), Response.json({ ack: "success", account_balance: "12.34" }));
    expect(await read.client.getBalanceMinor()).toBe(1234);
    expect(read.sent).toHaveLength(3);

    for (const answer of [new Response("", { status: 503 }), new Error("reset"), new Response("<html>")]) {
      const charge = clientWith(answer);
      await expect(charge.client.createLine({}, KEY)).rejects.toMatchObject({ name: "KeepgoError", notPerformed: false });
      expect(charge.sent).toHaveLength(1);
    }
  });

  it.each([{ ack: "fail" }, { ack: "Success" }, {}])("doesn't trust a complete eSIM sent with HTTP 200 and %j", async (ack) => {
    const { client, sent } = clientWith(Response.json({ ...ack, sim_card: { iccid: "8900000000000001", lpa_code: "LPA:1$a$b" }, transaction_id: 7 }));
    await expect(client.createLine({}, KEY)).rejects.toMatchObject({ name: "KeepgoError", notPerformed: false });
    expect(sent).toHaveLength(1);
  });

  it("accepts unknown extra fields", async () => {
    const { client } = clientWith(
      Response.json({ ack: "success", brand_new: 1, sim_card: { iccid: 8900000000000001, lpa_code: "LPA:1$a$b", extra: {} }, transaction_id: 7 }),
    );
    const { data } = await client.createLine({}, KEY);
    expect(data.sim_card[0]).toMatchObject({ iccid: "8900000000000001", lpa_code: "LPA:1$a$b" });
    expect(data.transaction_id).toBe("7");
  });

  it("keeps activation codes out of error messages", async () => {
    const { client } = clientWith(Response.json({ ack: "fail", reason: "Bad LPA:1$smdp.test$SECRET-CODE" }, { status: 400 }));
    const error = await client.createLine({}, KEY).catch((caught: Error) => caught);
    expect((error as Error).message).not.toContain("SECRET-CODE");
    expect(redact("line 8937204016150000001 LPA:1$x$SECRET")).not.toMatch(/SECRET|8937204016150000001/);
    expect(maskIccid("8937204016150000001")).not.toContain("0401615");
  });
});

describe("settings", () => {
  it("keeps purchases off unless everything is there", () => {
    expect(readKeepgoConfig({}).config.purchasesEnabled).toBe(false);
    const { config: result, problem } = readKeepgoConfig({ KEEPGO_API_KEY: "very-secret", KEEPGO_ACCESS_TOKEN: "x", KEEPGO_PURCHASES_ENABLED: "true" });
    expect(result.purchasesEnabled).toBe(false);
    expect(problem).toMatch(/KEEPGO_WEBHOOK_SECRET/);
    expect(problem).not.toContain("very-secret");
    expect(readKeepgoConfig({ KEEPGO_PURCHASES_ENABLED: "yes" }).problem).toBeTruthy();
  });
});

describe("webhook signature", () => {
  const body = JSON.stringify({ id: "e1", event: "simcard.usage.changed", timestamp: new Date().toISOString(), data: { iccid: "1" } });
  const sign = (text: string, secret = "s3cret") => createHmac("sha256", secret).update(text).digest("base64");

  it("accepts the exact body, also with the second of two secrets", () => {
    expect(readKeepgoWebhook(body, sign(body), ["s3cret"])).toMatchObject({ id: "e1" });
    expect(readKeepgoWebhook(body, sign(body, "old"), ["new", "old"])).toMatchObject({ id: "e1" });
  });

  it.each([
    ["a changed body", body.replace('"1"', '"2"'), sign(body)],
    ["another secret", body, sign(body, "guess")],
    ["no signature", body, null],
  ])("refuses %s", (_name, text, signature) => {
    expect(() => readKeepgoWebhook(text, signature, ["s3cret"])).toThrow(WebhookRejectedError);
  });

  it("refuses events older than two hours, and skips the Stripe one", () => {
    const now = Date.now();
    expect(() => readKeepgoWebhook(body, sign(body), ["s3cret"], now + 119 * 60_000)).not.toThrow();
    expect(() => readKeepgoWebhook(body, sign(body), ["s3cret"], now + 121 * 60_000)).toThrow(/too old/);
    const stripe = JSON.stringify({ id: "evt", type: "payment_intent.succeeded" });
    expect(readKeepgoWebhook(stripe, sign(stripe), ["s3cret"])).toBeNull();
  });
});
