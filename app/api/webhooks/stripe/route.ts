import { WebhookSource } from "@/lib/generated/prisma/enums";
import { checkoutService, stripe } from "@/server/container";
import { AppError } from "@/server/core/errors";
import { recordWebhook } from "@/server/modules/orders/webhooks";

/**
 * Stripe → us. Point a Stripe webhook endpoint at /api/webhooks/stripe/ with
 * the checkout.session.completed, checkout.session.async_payment_succeeded and
 * checkout.session.expired events, and put its signing secret in
 * STRIPE_WEBHOOK_SECRET.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  let event;
  try {
    event = stripe.verifyWebhook(rawBody, req.headers.get("stripe-signature"), process.env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    const status = error instanceof AppError ? error.status : 400;
    return Response.json({ error: (error as Error).message }, { status });
  }

  return recordWebhook(WebhookSource.STRIPE, event.id, event.type, event, async () => {
    const session = event.data.object as { id?: string };
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
      case "checkout.session.expired":
        if (session.id) await checkoutService.confirmPayment(session.id);
        return true;
      default:
        return false;
    }
  });
}
