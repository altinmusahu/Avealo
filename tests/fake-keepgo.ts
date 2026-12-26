import { randomUUID } from "node:crypto";
import { KeepgoClient } from "@/server/modules/keepgo/client";

type Line = {
  iccid: string;
  bundleId: number;
  bundle: string;
  lpa: string | null;
  packages: { id: number; mb: number; at: Date }[];
};
type Answer = { status: number; body: unknown; headers?: Record<string, string> };

const stamp = (date: Date) => date.toISOString().slice(0, 19).replace("T", " ");

/**
 * A small stand-in for Keepgo that behaves the way its documentation says:
 * balance, lines, transactions, and idempotency keys that replay a success.
 */
export class FakeKeepgo {
  balance = 100;
  price = 1;
  lines: Line[] = [];
  transactions: { id: string; at: Date }[] = [];
  requests: { method: string; path: string; key: string | null; body: string | null }[] = [];
  asyncOrders = new Map<string, { status: string; iccid?: string; reason?: string }>();
  refills = [{ title: "1 GB", amount_mb: 1024, amount_days: 7, price_usd: 1, voice_minutes: null, sms_count: null }];
  /** Runs instead of (or around) the next charging calls, first in first out. */
  faults: ((carryOut: () => Answer) => Answer | Promise<Answer>)[] = [];
  private readonly answers = new Map<string, { request: string; answer: Answer }>();
  private serial = 0;

  readonly client = new KeepgoClient(
    { baseUrl: "https://keepgo.test/api/v2", apiKey: "key", accessToken: "token", webhookSecrets: ["secret"], purchasesEnabled: true },
    (input, init) => this.handle(String(input), init),
    1,
  );

  /** Calls that spend money. */
  get charges() {
    return this.requests.filter(({ method, path }) => method === "POST" && /create|refill$/.test(path));
  }

  addLine(overrides: Partial<Line> = {}): Line {
    this.serial++;
    const line: Line = {
      iccid: `89000000000000${String(1000 + this.serial)}`,
      bundleId: 1,
      bundle: "Testland",
      lpa: `LPA:1$smdp.test$CODE-${this.serial}`,
      packages: [{ id: this.serial, mb: 1024, at: new Date() }],
      ...overrides,
    };
    this.lines.push(line);
    return line;
  }

  private charge() {
    this.balance -= this.price;
    const id = `TX_${randomUUID()}`;
    this.transactions.push({ id, at: new Date() });
    return id;
  }

  private json({ status, body, headers }: Answer) {
    return new Response(JSON.stringify(body), { status, headers: { "x-request-id": randomUUID(), ...headers } });
  }

  private async handle(url: string, init?: RequestInit): Promise<Response> {
    const { pathname } = new URL(url);
    const path = pathname.replace("/api/v2", "");
    const method = init?.method ?? "GET";
    const key = new Headers(init?.headers).get("idempotency-key");
    const body = typeof init?.body === "string" ? init.body : null;
    this.requests.push({ method, path, key, body });
    if (method === "GET") return this.json(this.read(path));
    if (!key) return this.json({ status: 200, body: { ack: "success" } });

    const carryOut = (): Answer => {
      const known = this.answers.get(key);
      if (known) {
        return known.request === `${path}${body}`
          ? { ...known.answer, headers: { "idempotency-relayed": key } }
          : { status: 422, body: { message: "reused", code: "idempotency_key_mismatch" } };
      }
      const answer = this.buy(path, JSON.parse(body ?? "{}"));
      if (answer.status === 200) this.answers.set(key, { request: `${path}${body}`, answer });
      return answer;
    };
    const fault = this.faults.shift();
    return this.json(fault ? await fault(carryOut) : carryOut());
  }

  private buy(path: string, body: { bundle_id?: number; refill_mb?: number; amount_mb?: number }): Answer {
    if (this.balance < this.price) return { status: 400, body: { ack: "fail", reason: "Payment failed", code: "payment_method_missing" } };
    if (path === "/line/create_async") {
      this.charge();
      const id = randomUUID();
      this.asyncOrders.set(id, { status: "processing" });
      return { status: 200, body: { ack: "success", request_id: id } };
    }
    if (path === "/line/create") {
      const transaction = this.charge();
      const line = this.addLine({ bundleId: body.bundle_id });
      return {
        status: 200,
        body: {
          ack: "success",
          sim_card: { iccid: line.iccid, lpa_code: line.lpa, phone_number: null },
          data_bundle_id: line.packages[0].id,
          transaction_id: transaction,
        },
      };
    }
    const line = this.lines.find((candidate) => path === `/line/${candidate.iccid}/refill`);
    if (!line) return { status: 400, body: { ack: "fail", reason: "SIM card not found", code: "line_not_found" } };
    const transaction = this.charge();
    const added = { id: 1000 + ++this.serial, mb: body.amount_mb ?? 0, at: new Date() };
    line.packages.push(added);
    return { status: 200, body: { ack: "success", data_bundle_id: added.id, transaction_id: transaction } };
  }

  private describe(line: Line) {
    const kb = line.packages.reduce((sum, item) => sum + item.mb * 1024, 0);
    return {
      iccid: line.iccid,
      status: "Registered",
      allowed_usage_kb: kb,
      remaining_usage_kb: kb,
      bundle: line.bundle,
      data_bundles: line.packages.map((item) => ({
        id: item.id,
        status: "Non-active",
        allowed_usage_kb: item.mb * 1024,
        remaining_usage_kb: item.mb * 1024,
        assigned_at: stamp(item.at),
        expire_at: null,
      })),
    };
  }

  private read(path: string): Answer {
    const ok = (body: object): Answer => ({ status: 200, body: { ack: "success", ...body } });
    if (path === "/account_balance") return ok({ account_balance: this.balance });
    if (path === "/lines") {
      return ok({ sim_cards: { current_page: 1, last_page: 1, total: this.lines.length, items: this.lines.map((line) => this.describe(line)) } });
    }
    if (path === "/transactions") {
      return ok({
        transactions: { data: this.transactions.map(({ id, at }) => ({ transaction_id: id, created_at: stamp(at), status: "success", amount: this.price })) },
      });
    }
    if (path.startsWith("/request/")) {
      const order = this.asyncOrders.get(path.slice("/request/".length));
      if (!order) return { status: 404, body: { ack: "fail", code: "request_not_found" } };
      const line = this.lines.find((candidate) => candidate.iccid === order.iccid);
      return ok({
        status: order.status,
        result: line ? { sim_cards: [{ iccid: line.iccid, lpa_code: line.lpa, phone_number: null }] } : { reason: order.reason ?? null },
      });
    }
    const line = this.lines.find((candidate) => path.startsWith(`/line/${candidate.iccid}/`));
    if (!line) return { status: 404, body: { ack: "fail", code: "line_not_found" } };
    if (path.endsWith("/available_refills")) return ok({ available_refills: this.refills });
    return ok({ sim_card: { ...this.describe(line), lpa_code: line.lpa, bundle_id: line.bundleId, block_tier: null } });
  }
}
