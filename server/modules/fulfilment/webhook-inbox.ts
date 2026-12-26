import "server-only";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { WebhookSource, WebhookStatus } from "@/lib/generated/prisma/enums";
import type { PayseraCallback } from "@/server/modules/orders/paysera-events";
import type { KeepgoEvent } from "@/server/modules/keepgo/webhook";
import { acquireLease, releaseLease } from "./lease";

const MINUTE = 60 * 1000;

type Handlers = {
  keepgo: (event: KeepgoEvent) => Promise<boolean>;
  paysera: (event: PayseraCallback) => Promise<boolean>;
};

/**
 * Works through stored webhooks: every Keepgo event, and payment events that
 * were replayed from the admin panel or whose request died before finishing.
 */
export class WebhookInbox {
  constructor(
    private readonly db: PrismaClient,
    private readonly handlers: Handlers,
    private readonly owner: string,
  ) {}

  async process(limit = 50) {
    // One worker at a time keeps a line's events in order.
    if (!(await acquireLease(this.db, "webhooks", this.owner, 5 * MINUTE))) return 0;
    try {
      const events = await this.db.webhookEvent.findMany({
        where: {
          status: WebhookStatus.RECEIVED,
          OR: [
            { source: WebhookSource.KEEPGO },
            // Payment events are handled as they arrive; only leftovers end up here.
            { source: WebhookSource.PAYSERA, receivedAt: { lt: new Date(Date.now() - 2 * MINUTE) } },
          ],
        },
        orderBy: { receivedAt: "asc" },
        take: limit,
        select: { id: true, source: true, type: true, payload: true },
      });
      for (const event of events) {
        let result: { status: WebhookStatus; error: string | null };
        try {
          const handled =
            event.source === WebhookSource.KEEPGO
              ? await this.handlers.keepgo(event.payload as unknown as KeepgoEvent)
              : await this.handlers.paysera({ type: event.type, payload: event.payload });
          result = { status: handled ? WebhookStatus.PROCESSED : WebhookStatus.IGNORED, error: null };
        } catch (error) {
          console.error(`[webhook] ${event.source} ${event.type} failed:`, (error as Error).message);
          result = { status: WebhookStatus.FAILED, error: (error as Error).message.slice(0, 1000) };
        }
        await this.db.webhookEvent.update({ where: { id: event.id }, data: { ...result, processedAt: new Date() } });
      }
      return events.length;
    } finally {
      await releaseLease(this.db, "webhooks", this.owner);
    }
  }
}
