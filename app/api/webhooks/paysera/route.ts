import { WebhookSource } from "@/lib/generated/prisma/enums";
import { adminOrdersService, checkoutService, paysera } from "@/server/container";
import { AppError } from "@/server/core/errors";
import { recordWebhook } from "@/server/modules/orders/webhooks";

/**
 * Paysera → us. Every checkout order is created with this URL as its
 * callback_url, so there's nothing to set up in the Merchant Portal.
 * Signed with X-Paysera-Signature (HMAC-SHA256 of the body, keyed with
 * PAYSERA_CLIENT_SECRET); X-Paysera-Callback-Id is the same on every retry.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  let event;
  try {
    event = paysera.verifyWebhook(rawBody, req.headers.get("x-paysera-signature"));
  } catch (error) {
    const status = error instanceof AppError ? error.status : 400;
    return Response.json({ error: (error as Error).message }, { status });
  }

  const callbackId =
    req.headers.get("x-paysera-callback-id") ?? `${event.event.type}:${event.event.name}:${event.order?.paysera_order_id}:${event.timestamp}`;
  const type = `${event.event.type}.${event.event.name}`;

  return recordWebhook(WebhookSource.PAYSERA, callbackId, type, event, async () => {
    switch (event.event.type) {
      // Paid, part-paid, cancelled, or a payment's status moved: re-read the order from Paysera.
      case "order":
      case "payment":
        if (event.event.name === "payer.details_updated") return false;
        return checkoutService.confirmByPaymentRef({
          payseraOrderId: event.order?.paysera_order_id,
          orderNumber: event.order?.merchant_order_id,
        });
      case "refund":
        if (!event.refund) return false;
        return adminOrdersService.applyRefundStatus(event.refund.id, event.refund.status);
      default:
        return false;
    }
  });
}
