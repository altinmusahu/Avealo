import "server-only";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { WebhookStatus } from "@/lib/generated/prisma/enums";
import { ConflictError, NotFoundError } from "@/server/core/errors";
import { ADMIN_PAGE_SIZE, DAY_MS, pageArgs } from "./admin.shared";
import type { WebhooksQuery } from "./admin.schema";

export class AdminWebhooksService {
  constructor(private readonly db: PrismaClient) {}

  async list({ source, status, page }: WebhooksQuery) {
    const where: Prisma.WebhookEventWhereInput = { source, status };
    const since = new Date(Date.now() - DAY_MS);
    const [rows, total, last24h, latest] = await Promise.all([
      this.db.webhookEvent.findMany({
        where,
        orderBy: { receivedAt: "desc" },
        ...pageArgs(page),
        select: { id: true, source: true, type: true, status: true, externalId: true, receivedAt: true },
      }),
      this.db.webhookEvent.count({ where }),
      this.db.webhookEvent.groupBy({
        by: ["status"],
        where: { source, receivedAt: { gte: since } },
        _count: { _all: true },
      }),
      this.db.webhookEvent.findFirst({ where: { source }, orderBy: { receivedAt: "desc" }, select: { receivedAt: true } }),
    ]);

    const stats = { RECEIVED: 0, PROCESSED: 0, IGNORED: 0, FAILED: 0, total: 0 };
    for (const row of last24h) {
      stats[row.status] = row._count._all;
      stats.total += row._count._all;
    }
    return { rows, total, page, pageSize: ADMIN_PAGE_SIZE, stats, lastReceivedAt: latest?.receivedAt ?? null };
  }

  get(id: string) {
    return this.db.webhookEvent.findUnique({ where: { id } });
  }

  /** Back to RECEIVED so the webhook processor handles the stored payload again. */
  async replay(id: string) {
    const event = await this.require(id);
    if (event.status === WebhookStatus.RECEIVED) throw new ConflictError("This event is already queued");
    await this.db.webhookEvent.update({
      where: { id },
      data: { status: WebhookStatus.RECEIVED, error: null, processedAt: null },
    });
    return { queued: true };
  }

  async ignore(id: string) {
    const event = await this.require(id);
    if (event.status === WebhookStatus.IGNORED) return { ignored: true };
    if (event.status === WebhookStatus.PROCESSED) throw new ConflictError("Processed events can’t be ignored");
    await this.db.webhookEvent.update({
      where: { id },
      data: { status: WebhookStatus.IGNORED, processedAt: new Date() },
    });
    return { ignored: true };
  }

  private async require(id: string) {
    const event = await this.db.webhookEvent.findUnique({ where: { id }, select: { status: true } });
    if (!event) throw new NotFoundError("Webhook event");
    return event;
  }
}
