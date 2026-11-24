import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { AppError } from "./errors";

/** The fields of a Checkout Session we read. */
export type StripeCheckoutSession = {
  id: string;
  url: string | null;
  status: "open" | "complete" | "expired";
  payment_status: "paid" | "unpaid" | "no_payment_required";
  payment_intent: string | null;
  client_reference_id: string | null;
  amount_total: number | null;
  currency: string | null;
  metadata: Record<string, string> | null;
};

export type StripeEvent = {
  id: string;
  type: string;
  data: { object: Record<string, unknown> };
};

/** Webhook events older than this are refused, so a captured request can't be replayed later. */
const WEBHOOK_TOLERANCE_SECONDS = 300;

export type RefundReason = "requested_by_customer" | "duplicate" | "fraudulent";

export type StripeRefund = {
  id: string;
  status: "pending" | "requires_action" | "succeeded" | "failed" | "canceled";
};

/** Stripe isn't configured, or refused / couldn't be reached. */
export class PaymentGatewayError extends AppError {
  constructor(message: string, status = 502) {
    super(status, "PAYMENT_GATEWAY_ERROR", message);
  }
}

/**
 * The few Stripe calls the admin panel needs, through Stripe's REST API
 * (https://docs.stripe.com/api) so no SDK is required. Every write carries an
 * Idempotency-Key, so a double-click or retry can never refund twice.
 */
export class StripeGateway {
  constructor(private readonly secretKey: string | undefined) {}

  get configured() {
    return Boolean(this.secretKey);
  }

  refund(input: {
    paymentIntentId: string;
    amountMinor: number;
    reason: RefundReason;
    idempotencyKey: string;
  }) {
    return this.post<StripeRefund>(
      "/v1/refunds",
      {
        payment_intent: input.paymentIntentId,
        amount: String(input.amountMinor),
        reason: input.reason,
      },
      input.idempotencyKey,
    );
  }

  /**
   * A hosted Stripe Checkout page for one order. Stripe shows the card form
   * plus Apple Pay, Google Pay and any other methods enabled in the Dashboard.
   */
  createCheckoutSession(input: {
    orderId: string;
    orderNumber: string;
    email: string;
    currency: string;
    lineItem: { name: string; description: string; amountMinor: number };
    successUrl: string;
    cancelUrl: string;
  }) {
    return this.post<StripeCheckoutSession>(
      "/v1/checkout/sessions",
      {
        mode: "payment",
        client_reference_id: input.orderId,
        customer_email: input.email,
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        "line_items[0][quantity]": "1",
        "line_items[0][price_data][currency]": input.currency.toLowerCase(),
        "line_items[0][price_data][unit_amount]": String(input.lineItem.amountMinor),
        "line_items[0][price_data][product_data][name]": input.lineItem.name,
        "line_items[0][price_data][product_data][description]": input.lineItem.description,
        "metadata[orderId]": input.orderId,
        "metadata[orderNumber]": input.orderNumber,
        "payment_intent_data[metadata][orderId]": input.orderId,
        "payment_intent_data[metadata][orderNumber]": input.orderNumber,
        // Unpaid sessions close after 30 minutes (Stripe's minimum), so prices can't go stale.
        expires_at: String(Math.floor(Date.now() / 1000) + 30 * 60),
      },
      `checkout:${input.orderId}`,
    );
  }

  retrieveCheckoutSession(sessionId: string) {
    return this.get<StripeCheckoutSession>(`/v1/checkout/sessions/${encodeURIComponent(sessionId)}`);
  }

  /**
   * Checks a webhook's Stripe-Signature header against STRIPE_WEBHOOK_SECRET
   * (https://docs.stripe.com/webhooks#verify-manually) and returns the event.
   */
  verifyWebhook(rawBody: string, signatureHeader: string | null, secret: string | undefined): StripeEvent {
    if (!secret) throw new PaymentGatewayError("Stripe webhooks aren’t configured (set STRIPE_WEBHOOK_SECRET)", 503);
    const parts = new Map<string, string[]>();
    for (const part of (signatureHeader ?? "").split(",")) {
      const [key, value] = part.split("=", 2);
      if (key && value) parts.set(key, [...(parts.get(key) ?? []), value]);
    }
    const timestamp = Number(parts.get("t")?.[0]);
    const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest();
    const valid = (parts.get("v1") ?? []).some((signature) => {
      const given = Buffer.from(signature, "hex");
      return given.length === expected.length && timingSafeEqual(given, expected);
    });
    if (!Number.isFinite(timestamp) || !valid) throw new PaymentGatewayError("Invalid Stripe signature", 400);
    if (Math.abs(Date.now() / 1000 - timestamp) > WEBHOOK_TOLERANCE_SECONDS) {
      throw new PaymentGatewayError("Stripe webhook is too old", 400);
    }
    return JSON.parse(rawBody) as StripeEvent;
  }

  cancelPaymentIntent(paymentIntentId: string) {
    return this.post<{ id: string; status: string }>(
      `/v1/payment_intents/${encodeURIComponent(paymentIntentId)}/cancel`,
      { cancellation_reason: "abandoned" },
      `admin-cancel:${paymentIntentId}`,
    );
  }

  private get<T>(path: string): Promise<T> {
    return this.send<T>(path, { method: "GET" });
  }

  private post<T>(path: string, params: Record<string, string>, idempotencyKey: string): Promise<T> {
    return this.send<T>(path, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": idempotencyKey },
      body: new URLSearchParams(params),
    });
  }

  private async send<T>(path: string, init: { method: string; headers?: Record<string, string>; body?: URLSearchParams }): Promise<T> {
    if (!this.secretKey) {
      throw new PaymentGatewayError("Stripe isn’t configured on this server (set STRIPE_SECRET_KEY)", 503);
    }
    let res: Response;
    try {
      res = await fetch(`https://api.stripe.com${path}`, {
        method: init.method,
        headers: { Authorization: `Bearer ${this.secretKey}`, ...init.headers },
        body: init.body,
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      throw new PaymentGatewayError(`Stripe unreachable: ${(err as Error).message}`);
    }
    const body = (await res.json().catch(() => null)) as (T & { error?: { message?: string } }) | null;
    if (!res.ok || !body) {
      throw new PaymentGatewayError(`Stripe refused the request: ${body?.error?.message ?? res.statusText}`);
    }
    return body;
  }
}
