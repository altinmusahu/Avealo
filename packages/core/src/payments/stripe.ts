import type { Currency } from "@route66/db";
import Stripe from "stripe";

export type { Stripe };

export type CreatedPaymentIntent = { id: string; clientSecret: string };
export type CreatedRefund = { id: string; status: "PENDING" | "SUCCEEDED" | "FAILED" };

/** The slice of Stripe the app uses — small enough to fake in tests. */
export interface PaymentGateway {
  createPaymentIntent(input: {
    amountMinor: number;
    currency: Currency;
    email: string;
    metadata: Record<string, string>;
    idempotencyKey: string;
  }): Promise<CreatedPaymentIntent>;

  refund(input: {
    paymentIntentId: string;
    amountMinor: number;
    metadata: Record<string, string>;
    idempotencyKey: string;
  }): Promise<CreatedRefund>;

  /** Verifies the signature against the raw body. Throws when it does not match. */
  verifyWebhook(rawBody: string, signature: string): Promise<Stripe.Event>;
}

export function refundStatus(status: string | null): CreatedRefund["status"] {
  if (status === "succeeded") return "SUCCEEDED";
  if (status === "failed" || status === "canceled") return "FAILED";
  return "PENDING";
}

export function createStripeGateway(options: {
  secretKey: string;
  webhookSecret: string;
}): PaymentGateway {
  const stripe = new Stripe(options.secretKey, { maxNetworkRetries: 2, timeout: 20_000 });

  return {
    async createPaymentIntent({ amountMinor, currency, email, metadata, idempotencyKey }) {
      const intent = await stripe.paymentIntents.create(
        {
          amount: amountMinor,
          currency: currency.toLowerCase(),
          // Card, Apple Pay, Google Pay and TWINT (CHF) as enabled in the Stripe dashboard.
          automatic_payment_methods: { enabled: true },
          receipt_email: email,
          metadata,
        },
        { idempotencyKey },
      );
      if (!intent.client_secret) throw new Error("Stripe returned no client secret");
      return { id: intent.id, clientSecret: intent.client_secret };
    },

    async refund({ paymentIntentId, amountMinor, metadata, idempotencyKey }) {
      const refund = await stripe.refunds.create(
        { payment_intent: paymentIntentId, amount: amountMinor, metadata },
        { idempotencyKey },
      );
      return { id: refund.id, status: refundStatus(refund.status) };
    },

    verifyWebhook(rawBody, signature) {
      return stripe.webhooks.constructEventAsync(rawBody, signature, options.webhookSecret);
    },
  };
}
