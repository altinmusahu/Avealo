import "server-only";
import { z } from "zod";
import type { KeepgoConfig } from "./env";
import { KeepgoDisabledError, KeepgoError, redact } from "./errors";
import {
  asyncAcceptedSchema,
  asyncResultSchema,
  availableRefillsSchema,
  balanceSchema,
  bundleNetworksSchema,
  bundleSchema,
  bundlesSchema,
  createdLineSchema,
  lineDetailsSchema,
  linesSchema,
  refilledSchema,
  refundSchema,
  transactionsSchema,
  type KeepgoBundle,
} from "./schemas";

const READ_TIMEOUT_MS = 30_000;
/** Issuing a line can take a while; giving up early only creates unknown outcomes. */
const CHARGE_TIMEOUT_MS = 120_000;
const READ_ATTEMPTS = 4;
const RETRIABLE = new Set([429, 500, 502, 503, 504]);

export type KeepgoAnswer<T> = { data: T; requestId: string | null; relayed: boolean };

type Request<T> = {
  method: "GET" | "POST";
  path: string;
  schema: z.ZodType<T>;
  body?: unknown;
  idempotencyKey?: string;
  timeoutMs?: number;
  /** /refund answers without an "ack" field. */
  ack?: boolean;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The only place that talks to Keepgo. Server-side only.
 *
 * Reads are retried. Calls that spend money (`createLine`, `createLineAsync`,
 * `refillLine`) are sent exactly once per invocation and never retried here:
 * the fulfilment engine decides what happens after an unclear answer.
 */
export class KeepgoClient {
  constructor(
    private readonly config: KeepgoConfig,
    private readonly fetcher: typeof fetch = (...args) => fetch(...args),
    /** Base delay between read retries. */
    private readonly backoffMs = 500,
  ) {}

  get configured() {
    return Boolean(this.config.apiKey && this.config.accessToken);
  }

  get purchasesEnabled() {
    return this.configured && this.config.purchasesEnabled;
  }

  // ─── Reads ────────────────────────────────────────────────────────────────

  async getBalanceMinor() {
    const { data } = await this.read("/account_balance", balanceSchema);
    return Math.floor(data.account_balance * 100 + 1e-6);
  }

  /** `withAsync` adds the bundles that can only be ordered asynchronously. Unreadable bundles are skipped and counted. */
  async listBundles(withAsync: boolean): Promise<{ bundles: KeepgoBundle[]; skipped: number }> {
    const { data } = await this.read(`/bundles${withAsync ? "?with_async=true" : ""}`, bundlesSchema);
    const bundles = data.bundles.flatMap((raw) => {
      const parsed = bundleSchema.safeParse(raw);
      return parsed.success ? [parsed.data] : [];
    });
    return { bundles, skipped: data.bundles.length - bundles.length };
  }

  async getBundleNetworks(id: number) {
    const { data } = await this.read(`/bundles/${id}`, bundleNetworksSchema);
    return data.bundle.networks;
  }

  async getLines(page: number, perPage = 100) {
    const { data } = await this.read(`/lines?page=${page}&per_page=${perPage}`, linesSchema);
    return data.sim_cards;
  }

  async getLine(iccid: string) {
    const { data } = await this.read(`/line/${encodeURIComponent(iccid)}/get_details`, lineDetailsSchema);
    return data.sim_card;
  }

  async getAvailableRefills(iccid: string) {
    const { data } = await this.read(`/line/${encodeURIComponent(iccid)}/available_refills`, availableRefillsSchema);
    return data.available_refills;
  }

  /** Newest first. */
  async getTransactions(page = 1, perPage = 100) {
    const query = `sort_field=created_at&sort_order=desc&page=${page}&per_page=${perPage}`;
    const { data } = await this.read(`/transactions?${query}`, transactionsSchema);
    return data.transactions.data;
  }

  getAsyncResult(requestId: string) {
    return this.read(`/request/${encodeURIComponent(requestId)}`, asyncResultSchema);
  }

  // ─── Calls that spend the balance ─────────────────────────────────────────

  createLine(body: unknown, idempotencyKey: string) {
    return this.charge("/line/create", createdLineSchema, body, idempotencyKey);
  }

  createLineAsync(body: unknown, idempotencyKey: string) {
    return this.charge("/line/create_async", asyncAcceptedSchema, body, idempotencyKey);
  }

  refillLine(iccid: string, body: unknown, idempotencyKey: string) {
    return this.charge(`/line/${encodeURIComponent(iccid)}/refill`, refilledSchema, body, idempotencyKey);
  }

  // ─── Line management (free of charge, sent once) ──────────────────────────

  async blockLine(iccid: string, reason: string) {
    await this.send({ method: "POST", path: `/line/${encodeURIComponent(iccid)}/block`, schema: anything, body: { reason } });
  }

  async restoreLine(iccid: string) {
    await this.send({ method: "POST", path: `/line/${encodeURIComponent(iccid)}/restore`, schema: anything });
  }

  /** Asks Keepgo's support for our money back; they review it by hand. */
  async requestRefund(iccid: string, reason: string, installed: boolean) {
    const { data } = await this.send({
      method: "POST",
      path: "/refund",
      schema: refundSchema,
      body: { iccids: [iccid], reason, installed },
      ack: false,
    });
    return data;
  }

  // ─── Transport ────────────────────────────────────────────────────────────

  private charge<T>(path: string, schema: z.ZodType<T>, body: unknown, idempotencyKey: string) {
    if (!this.purchasesEnabled) throw new KeepgoDisabledError("Keepgo purchases are switched off (KEEPGO_PURCHASES_ENABLED)");
    return this.send({ method: "POST", path, schema, body, idempotencyKey, timeoutMs: CHARGE_TIMEOUT_MS });
  }

  private async read<T>(path: string, schema: z.ZodType<T>): Promise<KeepgoAnswer<T>> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.send({ method: "GET", path, schema });
      } catch (error) {
        const retriable = error instanceof KeepgoError && (error.status === null || RETRIABLE.has(error.status));
        if (!retriable || attempt >= READ_ATTEMPTS) throw error;
        const backoff = this.backoffMs * 2 ** (attempt - 1) * (0.5 + Math.random());
        // A long Retry-After is the caller's to schedule, not ours to sit through.
        if (error.retryAfterMs !== null && error.retryAfterMs > 60_000) throw error;
        await sleep(Math.max(backoff, error.retryAfterMs ?? 0));
      }
    }
  }

  private async send<T>({ method, path, schema, body, idempotencyKey, timeoutMs, ack = true }: Request<T>): Promise<KeepgoAnswer<T>> {
    const { apiKey, accessToken, baseUrl } = this.config;
    if (!apiKey || !accessToken) throw new KeepgoDisabledError("Keepgo isn’t configured (KEEPGO_API_KEY, KEEPGO_ACCESS_TOKEN)");

    let response: Response;
    let raw: string;
    try {
      response = await this.fetcher(`${baseUrl}${path}`, {
        method,
        headers: {
          Accept: "application/json",
          apiKey,
          accessToken,
          ...(body !== undefined && { "Content-Type": "application/json" }),
          ...(idempotencyKey && { "Idempotency-Key": idempotencyKey }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        // Our keys must never follow a redirect to another host.
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs ?? READ_TIMEOUT_MS),
      });
      raw = await response.text();
    } catch (error) {
      const timedOut = (error as Error).name === "TimeoutError";
      throw new KeepgoError(timedOut ? "Keepgo didn’t answer in time" : "Keepgo couldn’t be reached", null, null);
    }

    const requestId = response.headers.get("x-request-id");
    const json = parseJson(raw);
    if (!response.ok || (ack && json?.ack !== "success")) {
      throw new KeepgoError(errorMessage(json, response.status), errorCode(json), response.status, requestId, retryAfter(response));
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      // Field names only: the values may hold an activation code.
      const fields = parsed.error.issues.map((issue) => issue.path.join(".")).slice(0, 5).join(", ");
      throw new KeepgoError(`Keepgo’s answer couldn’t be read (${fields || "body"})`, null, response.status, requestId);
    }
    return { data: parsed.data, requestId, relayed: response.headers.has("idempotency-relayed") };
  }
}

/** For calls whose only answer is `"ack": "success"`. */
const anything = z.unknown();

type Json = Record<string, unknown>;

function parseJson(raw: string): Json | null {
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : null;
  } catch {
    return null;
  }
}

/** The code sits at the top level or inside `error`, depending on what answered. */
function errorCode(json: Json | null) {
  const nested = json?.error as Json | undefined;
  const code = json?.code ?? (nested && typeof nested === "object" ? nested.code : undefined);
  return typeof code === "string" && code ? code : null;
}

function errorMessage(json: Json | null, status: number) {
  const nested = json?.error as Json | string | undefined;
  const message =
    json?.reason ?? json?.message ?? (typeof nested === "string" ? nested : nested && typeof nested === "object" ? nested.message : undefined);
  return redact(typeof message === "string" && message ? message : `Keepgo answered HTTP ${status}`).slice(0, 500);
}

function retryAfter(response: Response) {
  const value = response.headers.get("retry-after");
  if (!value) return null;
  const seconds = Number(value);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : new Date(value).getTime() - Date.now();
  return Number.isFinite(ms) ? Math.max(0, ms) : null;
}
