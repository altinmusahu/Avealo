import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { WebhookSource } from "@/lib/generated/prisma/enums";
import { keepgoWebhookSecrets } from "@/server/container";
import { KEEPGO_SIGNATURE_HEADER, readKeepgoWebhook, WebhookRejectedError } from "@/server/modules/keepgo/webhook";

/**
 * Keepgo → us: usage, low data, status and bundle changes. Set the address
 * https://<your domain>/api/webhooks/keepgo/ in the Keepgo account and its
 * secret in KEEPGO_WEBHOOK_SECRET. Only stores the event; the worker acts on it.
 */
export async function POST(req: Request) {
  if (keepgoWebhookSecrets.length === 0) return Response.json({ error: "Not configured" }, { status: 503 });
  // The signature covers the exact bytes, so the body is read before it's parsed.
  const rawBody = await req.text();
  let event;
  try {
    event = readKeepgoWebhook(rawBody, req.headers.get(KEEPGO_SIGNATURE_HEADER), keepgoWebhookSecrets);
  } catch (error) {
    if (!(error instanceof WebhookRejectedError)) throw error;
    return Response.json({ error: error.message }, { status: 400 });
  }
  if (!event) return Response.json({ received: true, ignored: true });

  try {
    // A repeated delivery has the same id and is dropped here.
    await db.webhookEvent.createMany({
      data: [{ source: WebhookSource.KEEPGO, externalId: event.id, type: event.event, payload: event as Prisma.InputJsonValue }],
      skipDuplicates: true,
    });
  } catch (error) {
    console.error("Keepgo webhook couldn’t be saved:", (error as Error).message);
    return Response.json({ error: "Couldn’t save the event" }, { status: 503 }); // Keepgo sends it again.
  }
  return Response.json({ received: true });
}
