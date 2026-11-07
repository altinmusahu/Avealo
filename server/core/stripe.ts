import "server-only";
import { AppError } from "./errors";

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

  cancelPaymentIntent(paymentIntentId: string) {
    return this.post<{ id: string; status: string }>(
      `/v1/payment_intents/${encodeURIComponent(paymentIntentId)}/cancel`,
      { cancellation_reason: "abandoned" },
      `admin-cancel:${paymentIntentId}`,
    );
  }

  private async post<T>(path: string, params: Record<string, string>, idempotencyKey: string): Promise<T> {
    if (!this.secretKey) {
      throw new PaymentGatewayError("Stripe isn’t configured on this server (set STRIPE_SECRET_KEY)", 503);
    }
    let res: Response;
    try {
      res = await fetch(`https://api.stripe.com${path}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.secretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
          "Idempotency-Key": idempotencyKey,
        },
        body: new URLSearchParams(params),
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
