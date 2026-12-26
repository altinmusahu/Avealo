import "server-only";
import type { PayseraWebhook } from "@/server/core/paysera";
import type { ClassicCallback } from "@/server/core/paysera-classic";
import type { AdminOrdersService } from "@/server/modules/admin/orders.service";
import type { CheckoutService } from "./checkout.service";

/** A verified Paysera callback as it's stored in webhook_events. */
export type PayseraCallback = { type: string; payload: unknown };

/** Acts on a verified Paysera callback; the same code runs on arrival and on a replay. False: nothing for us in it. */
export function payseraHandler(checkout: CheckoutService, orders: AdminOrdersService) {
  return async ({ type, payload }: PayseraCallback): Promise<boolean> => {
    if (type.startsWith("classic.")) return checkout.confirmClassicPayment(payload as ClassicCallback);
    const { event, order, refund } = payload as PayseraWebhook;
    switch (event.type) {
      // Paid, part-paid, cancelled, or a payment's status moved: re-read the order from Paysera.
      case "order":
      case "payment":
        if (event.name === "payer.details_updated") return false;
        return checkout.confirmByPaymentRef({ payseraOrderId: order?.paysera_order_id, orderNumber: order?.merchant_order_id });
      case "refund":
        return refund ? orders.applyRefundStatus(refund.id, refund.status) : false;
      default:
        return false;
    }
  };
}
