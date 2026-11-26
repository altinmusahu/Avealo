import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { AppError } from "@/server/core/errors";

/**
 * MegaEsim partner API, the ordering side (https://megaesim.com/reseller/docs/).
 * Catalogue reads for the public pages live in modules/catalogue/megaesim.ts;
 * these calls are never cached because they move money or need live state.
 */
const BASE_URL = "https://megaesim.com/api/v1/partner/";

export class ProviderError extends AppError {
  constructor(
    message: string,
    /** MegaEsim's error code, e.g. "plan_unavailable", "insufficient_balance". */
    readonly providerCode: string | null = null,
    status = 502,
  ) {
    super(status, "PROVIDER_ERROR", message);
  }
}

const amount = z.union([z.number(), z.string().regex(/^-?\d+(?:\.\d+)?$/).transform(Number)]);

export const providerPlanSchema = z.object({
  plan_id: z.string().regex(/^[PR]\d+$/),
  name: z.string(),
  plan_kind: z.enum(["data", "number"]),
  data_gb: amount.nullable(),
  validity_days: amount.pipe(z.number().int().positive()),
  is_unlimited: z.boolean(),
  network_type: z.string().nullish(),
  supports_hotspot: z.boolean().nullish(),
  fup_note: z.string().nullish(),
  terms: z.array(z.string()).nullish(),
  currency: z.literal("USD"),
  retail_price: amount.pipe(z.number().positive()),
  your_price: amount.nullish(),
});
export type ProviderPlan = z.infer<typeof providerPlanSchema>;

const esimSchema = z.object({
  item_id: z.union([z.number(), z.string()]).nullish(),
  plan: z.string().nullish(),
  country: z.string().nullish(),
  data_gb: amount.nullish(),
  validity_days: amount.nullish(),
  iccid: z.string().nullish(),
  lpa: z.string().nullish(),
  qr_url: z.string().nullish(),
  apn: z.string().nullish(),
  status: z.string(),
  expires_at: z.string().nullish(),
});
export type ProviderEsim = z.infer<typeof esimSchema>;

export const providerOrderSchema = z.object({
  /** A number on live orders; sandbox orders use strings like "test_939". */
  id: z.union([z.number(), z.string()]),
  order_number: z.string(),
  partner_ref: z.string(),
  /** processing | completed | provisioning_failed | refunded */
  status: z.string(),
  total: amount.nullish(),
  currency: z.string().nullish(),
  mode: z.string().nullish(),
  warning: z.string().nullish(),
  esims: z.array(esimSchema).default([]),
});
export type ProviderOrder = z.infer<typeof providerOrderSchema>;

const errorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

/** MegaEsim's partner_ref rule: 1 to 100 letters, digits, dot, dash or underscore. */
const PARTNER_REF = /^[A-Za-z0-9._-]{1,100}$/;

export class MegaEsimClient {
  constructor(
    private readonly apiKey: string | undefined,
    private readonly webhookSecret: string | undefined,
  ) {}

  get configured() {
    return Boolean(this.apiKey);
  }

  /** "test" for an mx_test_ sandbox key: orders are free and the eSIMs don't install. */
  get mode() {
    return this.apiKey?.startsWith("mx_test_") ? "test" : "live";
  }

  /** One plan with its live price, read fresh at checkout so nobody pays a stale price. */
  async getPlan(planId: string): Promise<ProviderPlan> {
    if (!/^[PR]\d+$/.test(planId)) throw new ProviderError("Unknown plan", "invalid_plan", 404);
    const body = await this.request("GET", `catalogue/plan?${new URLSearchParams({ plan_id: planId })}`);
    const plan = providerPlanSchema.safeParse(
      body && typeof body === "object" && "plan" in body ? (body as { plan: unknown }).plan : body,
    );
    if (!plan.success) throw new ProviderError("The eSIM provider returned an unexpected plan");
    return plan.data;
  }

  /**
   * Buys the eSIM. `partnerRef` is MegaEsim's idempotency key: repeating it
   * returns the original order and never charges twice.
   */
  async createOrder(input: { planId: string; partnerRef: string; email: string; acceptNumberTerms: boolean }) {
    if (!PARTNER_REF.test(input.partnerRef)) throw new ProviderError("Invalid order reference", "invalid_partner_ref");
    const body = await this.request("POST", "orders", {
      plan_id: input.planId,
      quantity: 1,
      partner_ref: input.partnerRef,
      end_user_email: input.email,
      ...(input.acceptNumberTerms ? { accept_number_terms: true } : {}),
    });
    const order = providerOrderSchema.safeParse(body);
    if (!order.success) throw new ProviderError("The eSIM provider returned an unexpected order");
    return order.data;
  }

  /** The order placed with this partner_ref, or null if none was. */
  async findOrder(partnerRef: string): Promise<ProviderOrder | null> {
    const body = await this.request("GET", `orders?${new URLSearchParams({ ref: partnerRef })}`);
    // A single order, a bare list, or a paginated envelope.
    const candidates: unknown[] = Array.isArray(body)
      ? body
      : body && typeof body === "object"
        ? "orders" in body
          ? ((body as { orders: unknown[] }).orders ?? [])
          : "data" in body
            ? ((body as { data: unknown[] }).data ?? [])
            : [body]
        : [];
    for (const candidate of candidates) {
      const order = providerOrderSchema.safeParse(candidate);
      if (order.success && order.data.partner_ref === partnerRef) {
        // Lists may leave the eSIMs out; fetch the full order for them.
        if (order.data.esims.length > 0) return order.data;
        const full = providerOrderSchema.safeParse(await this.request("GET", `orders/${order.data.id}`));
        return full.success ? full.data : order.data;
      }
    }
    return null;
  }

  /** Checks X-MegaEsim-Signature ("sha256=<hex HMAC of the raw body>"). */
  verifyWebhook(rawBody: string, signature: string | null) {
    if (!this.webhookSecret) throw new ProviderError("MegaEsim webhooks aren’t configured (set MEGAESIM_WEBHOOK_SECRET)", null, 503);
    const expected = Buffer.from(`sha256=${createHmac("sha256", this.webhookSecret).update(rawBody).digest("hex")}`);
    const given = Buffer.from(signature ?? "");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new ProviderError("Invalid MegaEsim signature", null, 400);
    }
  }

  private async request(method: "GET" | "POST", path: string, json?: unknown): Promise<unknown> {
    if (!this.apiKey) throw new ProviderError("The eSIM provider isn’t configured (set MEGAESIM_API_KEY)", null, 503);
    let response: Response;
    try {
      response = await fetch(new URL(path, BASE_URL), {
        method,
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${this.apiKey}`,
          "User-Agent": "Avealo/0.1",
          ...(json ? { "Content-Type": "application/json" } : {}),
        },
        body: json ? JSON.stringify(json) : undefined,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      throw new ProviderError(`The eSIM provider couldn’t be reached: ${(error as Error).message}`);
    }
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const parsed = errorSchema.safeParse(body);
      throw new ProviderError(
        parsed.success ? parsed.data.error.message : `The eSIM provider returned HTTP ${response.status}`,
        parsed.success ? parsed.data.error.code : null,
        response.status === 404 || response.status === 422 ? 409 : 502,
      );
    }
    return body;
  }
}
