import { randomInt } from "node:crypto";
import { Prisma, type Db, type OrderSource } from "@route66/db";
import type { CheckoutBody, CheckoutResult } from "@route66/shared";
import { AppError } from "../errors.ts";
import type { Logger } from "../logger.ts";
import type { PaymentGateway } from "../payments/stripe.ts";
import type { Repositories } from "../repositories/index.ts";
import type { PricingService } from "./pricing-service.ts";

// Crockford-style alphabet: no 0/O or 1/I/L, so numbers survive being read out loud.
const ORDER_NUMBER_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

export function generateOrderNumber() {
  let suffix = "";
  for (let i = 0; i < 6; i++) suffix += ORDER_NUMBER_ALPHABET[randomInt(ORDER_NUMBER_ALPHABET.length)];
  return `R66-${suffix}`;
}

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

export function createCheckoutService({
  db,
  repos,
  pricing,
  payments,
  logger,
}: {
  db: Db;
  repos: Repositories;
  pricing: PricingService;
  payments: PaymentGateway;
  logger: Logger;
}) {
  async function createOrder(
    body: CheckoutBody,
    userId: string | null,
    source: OrderSource,
  ) {
    const quote = await pricing.quote({ ...body, userId });

    // A clash on the 6-character order number is rare; retry with a fresh one.
    for (let attempt = 0; ; attempt++) {
      try {
        return await repos.orders.create(
          {
            orderNumber: generateOrderNumber(),
            userId,
            email: body.email,
            currency: quote.currency,
            subtotalMinor: quote.subtotalMinor,
            discountMinor: quote.discountMinor,
            totalMinor: quote.totalMinor,
            couponId: quote.coupon?.id ?? null,
            source,
          },
          quote.lines.map((line) => ({
            planId: line.planId,
            type: line.type,
            targetEsimId: line.targetEsimId,
            unitPriceMinor: line.unitPriceMinor,
            planName: line.planName,
            dataMb: line.dataMb,
            validityDays: line.validityDays,
          })),
        );
      } catch (error) {
        if (isUniqueViolation(error) && attempt < 4) continue;
        throw error;
      }
    }
  }

  return {
    async checkout(input: {
      body: CheckoutBody;
      userId: string | null;
      source: OrderSource;
    }): Promise<CheckoutResult> {
      const order = await createOrder(input.body, input.userId, input.source);
      const log = logger.child({ orderId: order.id, orderNumber: order.orderNumber });

      // Network call outside any DB transaction; the idempotency key makes a retry
      // of this exact order reuse the same PaymentIntent.
      let intent;
      try {
        intent = await payments.createPaymentIntent({
          amountMinor: order.totalMinor,
          currency: order.currency,
          email: order.email,
          metadata: { orderId: order.id, orderNumber: order.orderNumber },
          idempotencyKey: `order-${order.id}-payment-intent`,
        });
      } catch (error) {
        log.error({ err: error }, "could not create payment intent");
        await repos.orders.transition(order.id, ["PENDING"], "CANCELLED");
        throw new AppError("PAYMENT_FAILED", "We could not start the payment. Please try again.", undefined, {
          cause: error,
        });
      }

      await repos.payments.create({
        orderId: order.id,
        stripePaymentIntentId: intent.id,
        amountMinor: order.totalMinor,
        currency: order.currency,
      });
      log.info({ totalMinor: order.totalMinor, currency: order.currency }, "checkout started");

      return {
        orderId: order.id,
        orderNumber: order.orderNumber,
        clientSecret: intent.clientSecret,
        currency: order.currency,
        totalMinor: order.totalMinor,
      };
    },
  };
}

export type CheckoutService = ReturnType<typeof createCheckoutService>;
