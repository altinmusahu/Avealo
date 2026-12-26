import { WebhookSource } from "@/lib/generated/prisma/enums";
import { handlePayseraEvent, payseraClassic } from "@/server/container";
import { recordWebhook } from "@/server/modules/orders/webhooks";

/**
 * Paysera Checkout Classic → us: the result of a payment made in the card
 * window. Every request carries this URL as its callbackurl. Paysera sends
 * data + ss1/ss2 (GET by default, POST if chosen in the project settings)
 * and expects the body "OK".
 */
async function handle(req: Request) {
  const params = new URL(req.url).searchParams;
  if (req.method === "POST") {
    for (const [name, value] of new URLSearchParams(await req.text())) params.set(name, value);
  }

  let callback;
  try {
    callback = await payseraClassic.parseCallback(params);
  } catch (error) {
    console.error("Paysera card window callback refused:", (error as Error).message);
    return new Response((error as Error).message, { status: 400, headers: { "Content-Type": "text/plain" } });
  }

  return recordWebhook(
    WebhookSource.PAYSERA,
    `classic:${callback.requestid ?? callback.orderid}:${callback.status}`,
    `classic.status_${callback.status}`,
    callback,
    () => handlePayseraEvent({ type: `classic.status_${callback.status}`, payload: callback }),
    () => new Response("OK", { headers: { "Content-Type": "text/plain" } }),
  );
}

export const GET = handle;
export const POST = handle;
