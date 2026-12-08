import "server-only";
import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { WebhookStatus, type WebhookSource } from "@/lib/generated/prisma/enums";
import { isUniqueViolation } from "@/server/modules/admin/admin.shared";

/**
 * Stores an incoming webhook (so it shows in the admin panel and can be
 * replayed), runs `handle` once per event id, and answers the sender.
 * `handle` returns false for event types we don't act on.
 */
export async function recordWebhook(
  source: WebhookSource,
  externalId: string,
  type: string,
  payload: unknown,
  handle: () => Promise<boolean>,
  /** The success answer the sender expects; JSON `{ received: true }` by default. */
  acknowledge: () => Response = () => Response.json({ received: true }),
) {
  let eventId: string;
  try {
    ({ id: eventId } = await db.webhookEvent.create({
      data: { source, externalId, type, payload: payload as Prisma.InputJsonValue },
      select: { id: true },
    }));
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const existing = await db.webhookEvent.findUnique({
      where: { source_externalId: { source, externalId } },
      select: { id: true, status: true },
    });
    // A retry of an event we already handled: acknowledge it again, do nothing.
    if (!existing || existing.status === WebhookStatus.PROCESSED || existing.status === WebhookStatus.IGNORED) {
      return acknowledge();
    }
    eventId = existing.id;
  }

  try {
    const handled = await handle();
    await db.webhookEvent.update({
      where: { id: eventId },
      data: { status: handled ? WebhookStatus.PROCESSED : WebhookStatus.IGNORED, processedAt: new Date(), error: null },
    });
    return acknowledge();
  } catch (error) {
    console.error(`${source} webhook ${externalId} failed:`, error);
    await db.webhookEvent.update({
      where: { id: eventId },
      data: { status: WebhookStatus.FAILED, error: (error as Error).message.slice(0, 1000) },
    });
    // A 500 makes the sender retry later.
    return Response.json({ error: "Processing failed" }, { status: 500 });
  }
}
