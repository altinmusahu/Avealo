import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { AppError } from "./errors";

/*
 * Paysera Checkout (the "Modern" REST API): https://developers.paysera.com/guides/checkout-modern
 *
 *   1. POST /merchant-order/integration/v1/orders                  an order for the amount
 *   2. POST /checkout-payment-link/integration/v1/payment-links    a hosted payment page for it
 *   3. The customer pays there and returns to success_url / failure_url.
 *   4. Paysera POSTs signed webhooks to callback_url; GET the order to confirm.
 *
 * Credentials: the project's Integrations page in the Paysera Merchant Portal
 * (API credentials → client id and secret). Test payments: switch the project
 * to Test Mode there; the code stays the same.
 */

const API = "https://api.paysera.com";
const TOKEN_URL = `${API}/auth/realms/Paysera/protocol/openid-connect/token`;
/** Refresh the access token this long before Paysera says it expires. */
const TOKEN_MARGIN_MS = 5 * 60 * 1000;

/** Order statuses. Paysera spells "canceled" with one l in some places and two in others. */
export type PayseraOrderStatus = "pending_payment" | "paid" | "canceled" | "cancelled" | "closed";

export type PayseraOrder = {
  id: string;
  status: PayseraOrderStatus;
  reference: string;
  amount: number;
  amount_paid: number | null;
  tip_amount: number | null;
  currency: string;
};

/**
 * Payment statuses. Only `settled` means the money arrived; it can still move
 * on to `refunded` or `chargeback`.
 */
export type PayseraPaymentStatus =
  | "initiated"
  | "awaiting_authorization"
  | "authorized"
  | "processing"
  | "pending_settlement"
  | "on_hold"
  | "settled"
  | "failed"
  | "rejected"
  | "canceled"
  | "cancelled"
  | "expired"
  | "refunded"
  | "chargeback";

export type PayseraPayment = {
  id: string;
  status: PayseraPaymentStatus;
  amount: number;
  currency: string;
  order_id: string;
};

export type PayseraRefundStatus = "initiated" | "processing" | "completed" | "failed";

export type PayseraRefund = {
  refund_id: string;
  payment_id: string;
  amount: number;
  currency: string;
  status: PayseraRefundStatus;
};

/** A webhook body: an order snapshot, or a thin payment / refund / order-status event. */
export type PayseraWebhook = {
  version: number;
  event: { type: "order" | "payment" | "refund" | string; name: string };
  order?: { paysera_order_id?: string; merchant_order_id?: string; status?: string };
  payment?: { id: string; status: PayseraPaymentStatus; amount: number; currency: string };
  refund?: { id: string; payment_id: string; status: PayseraRefundStatus; amount: number; currency: string };
  timestamp: number;
};

/** A way to pay, as Paysera lists it for the project (`card-payment`, `apple-pay`, a bank…). */
export type PayseraMethod = {
  key: string;
  title: string;
  type: "card" | "pis" | string;
  flow: string;
  /** Countries the method can be used from (ISO 3166 alpha-2). */
  available_countries: string[];
  min_amount: number | null;
  max_amount: number | null;
};

/** Card payments (Visa, Mastercard…). Paysera lists it only once cards are enabled for the project. */
export const CARD_METHOD_KEY = "card-payment";

/**
 * Languages we know the payment page takes. Paysera doesn't publish the list, and
 * a refused language would stop the payment, so any other language pays in English.
 */
const PAGE_LANGUAGES = new Set(["en", "de", "fr", "it", "es"]);

/** Paysera isn't configured, or refused / couldn't be reached. */
export class PaymentGatewayError extends AppError {
  constructor(
    message: string,
    status = 502,
    /** The HTTP status Paysera answered with, when it answered. */
    readonly providerStatus: number | null = null,
  ) {
    super(status, "PAYMENT_GATEWAY_ERROR", message);
  }
}

/** A settled payment counts as received; everything before it is still in flight. */
export const PAYSERA_RECEIVED: PayseraPaymentStatus[] = ["settled"];
export const PAYSERA_FAILED: PayseraPaymentStatus[] = ["failed", "rejected", "canceled", "cancelled", "expired"];

export class PayseraGateway {
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly clientId: string | undefined,
    private readonly clientSecret: string | undefined,
  ) {}

  get configured() {
    return Boolean(this.clientId && this.clientSecret);
  }

  /** Step 1: the order Paysera collects money for. `reference` is our order number. */
  createOrder(input: {
    reference: string;
    amountMinor: number;
    currency: string;
    successUrl: string;
    failureUrl: string;
    callbackUrl: string;
  }) {
    return this.send<{ order_id: string }>("POST", "/merchant-order/integration/v1/orders", {
      purchase: { reference: input.reference, amount: input.amountMinor, currency: input.currency },
      redirect_urls: {
        success_url: input.successUrl,
        failure_url: input.failureUrl,
        callback_url: input.callbackUrl,
      },
    });
  }

  /**
   * Step 2: the hosted page the customer pays on. With `direct`, Paysera skips
   * its "choose a payment method" screen and opens that method straight away,
   * e.g. the card form for `card-payment`.
   */
  createPaymentLink(input: {
    orderId: string;
    name: string;
    amountMinor: number;
    language: string;
    email: string;
    lifetimeSeconds: number;
    direct?: { methodKey: string; countryCode: string };
  }) {
    return this.send<{ link_id: string; payment_URL: string }>("POST", "/checkout-payment-link/integration/v1/payment-links", {
      order_id: input.orderId,
      name: input.name,
      lifetime: input.lifetimeSeconds,
      experience: { language: PAGE_LANGUAGES.has(input.language) ? input.language : "en", ...(input.direct && { payment_flow: "direct_payment" }) },
      purchase: { amount: input.amountMinor },
      payer_information: { email: input.email },
      ...(input.direct && { payment_details: { key: input.direct.methodKey, country_code: input.direct.countryCode } }),
    });
  }

  /** The payment methods the project offers for this amount and currency. */
  async listMethods(amountMinor: number, currency: string): Promise<PayseraMethod[]> {
    const body = await this.send<{ items?: PayseraMethod[] }>(
      "GET",
      `/checkout-project/integration/v1/methods?${new URLSearchParams({ amount: String(amountMinor), currency })}`,
    );
    return body.items ?? [];
  }

  /** Stops an unpaid payment link from being paid later. */
  cancelPaymentLink(linkId: string) {
    return this.send<unknown>("PUT", `/checkout-payment-link/integration/v1/payment-links/${encodeURIComponent(linkId)}/cancel`);
  }

  getOrder(orderId: string) {
    return this.send<PayseraOrder>("GET", `/merchant-order/integration/v1/orders/${encodeURIComponent(orderId)}`);
  }

  async listPayments(orderId: string): Promise<PayseraPayment[]> {
    const body = await this.send<{ items?: PayseraPayment[]; data?: PayseraPayment[] } | PayseraPayment[]>(
      "GET",
      `/payment-executor/integration/v1/payments?${new URLSearchParams({ order_id: orderId })}`,
    );
    return Array.isArray(body) ? body : (body.items ?? body.data ?? []);
  }

  /**
   * Refunds a settled payment. Paysera allows one refund per payment (a partial
   * one too). The idempotency key makes a double-click or retry return the
   * same refund instead of sending a second one.
   */
  refund(input: { paymentId: string; amountMinor: number; currency: string; reference: string; idempotencyKey: string }) {
    return this.send<PayseraRefund>(
      "POST",
      `/payment-executor/integration/v1/payments/${encodeURIComponent(input.paymentId)}/refunds`,
      { amount: input.amountMinor, currency: input.currency, reference: input.reference.slice(0, 255) },
      { "Idempotency-Key": input.idempotencyKey },
    );
  }

  /**
   * Checks a webhook's X-Paysera-Signature: hex HMAC-SHA256 of the raw body,
   * keyed with the API client secret.
   */
  verifyWebhook(rawBody: string, signature: string | null): PayseraWebhook {
    if (!this.clientSecret) throw new PaymentGatewayError("Paysera isn’t configured (set PAYSERA_CLIENT_SECRET)", 503);
    const expected = createHmac("sha256", this.clientSecret).update(rawBody, "utf8").digest();
    const given = Buffer.from((signature ?? "").trim(), "hex");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      // 401 tells Paysera to stop retrying a request that will never verify.
      throw new PaymentGatewayError("Invalid Paysera signature", 401);
    }
    return JSON.parse(rawBody) as PayseraWebhook;
  }

  /**
   * The key in an order's return link. Only Paysera's redirect after paying
   * carries it, so it lets a guest see their order without an account.
   */
  returnKey(orderId: string) {
    return createHmac("sha256", this.clientSecret ?? "").update(`avealo-checkout-return:${orderId}`).digest("base64url");
  }

  checkReturnKey(orderId: string, key: string) {
    const expected = Buffer.from(this.returnKey(orderId));
    const given = Buffer.from(key);
    return Boolean(this.clientSecret) && given.length === expected.length && timingSafeEqual(given, expected);
  }

  // ─── Internals ─────────────────────────────────────────────────────────────

  private async accessToken() {
    if (this.token && Date.now() < this.token.expiresAt) return this.token.value;
    let res: Response;
    try {
      res = await fetch(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: this.clientId ?? "",
          client_secret: this.clientSecret ?? "",
        }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      throw new PaymentGatewayError(`Paysera unreachable: ${(err as Error).message}`);
    }
    const body = (await res.json().catch(() => null)) as { access_token?: string; expires_in?: number; error_description?: string } | null;
    if (!res.ok || !body?.access_token) {
      throw new PaymentGatewayError(`Paysera refused the API credentials: ${body?.error_description ?? res.statusText}`);
    }
    this.token = {
      value: body.access_token,
      expiresAt: Date.now() + Math.max(60_000, (body.expires_in ?? 3600) * 1000 - TOKEN_MARGIN_MS),
    };
    return this.token.value;
  }

  private async send<T>(method: string, path: string, json?: unknown, headers: Record<string, string> = {}): Promise<T> {
    if (!this.configured) {
      throw new PaymentGatewayError("Paysera isn’t configured on this server (set PAYSERA_CLIENT_ID and PAYSERA_CLIENT_SECRET)", 503);
    }
    const token = await this.accessToken();
    let res: Response;
    try {
      res = await fetch(`${API}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          ...(json === undefined ? {} : { "Content-Type": "application/json" }),
          ...headers,
        },
        body: json === undefined ? undefined : JSON.stringify(json),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      throw new PaymentGatewayError(`Paysera unreachable: ${(err as Error).message}`);
    }
    if (res.status === 401) this.token = null; // Revoked or expired early: fetch a new one next time.
    const text = await res.text();
    let body: (T & { message?: string; error_description?: string; error?: unknown }) | null = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      if (res.ok) throw new PaymentGatewayError("Paysera sent an unreadable response");
    }
    if (!res.ok) {
      // Paysera's error code (such as payment_link_cannot_be_canceled) and its explanation, when given.
      const code = typeof body?.error === "string" ? body.error : (body as { code?: string } | null)?.code;
      const reason = [code, body?.message ?? body?.error_description].filter(Boolean).join(": ") || res.statusText;
      throw new PaymentGatewayError(`Paysera refused the request (${res.status}): ${reason}`, res.status === 409 ? 409 : 502, res.status);
    }
    return body as T;
  }
}
