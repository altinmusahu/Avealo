import type { Db, DbClient, Prisma, WebhookSource } from "@route66/db";

export function createWebhookEventRepository(db: Db) {
  return {
    /**
     * Records a delivery. `isNew` is false when the same (source, externalId) arrived before —
     * the unique constraint makes this safe under concurrent deliveries.
     */
    async record(
      input: {
        source: WebhookSource;
        externalId: string;
        type: string;
        payload: Prisma.InputJsonValue;
      },
      tx: DbClient = db,
    ) {
      // ON CONFLICT DO NOTHING rather than catching P2002: a failed insert would abort an
      // enclosing Postgres transaction.
      const { count } = await tx.webhookEvent.createMany({ data: [input], skipDuplicates: true });
      const event = await tx.webhookEvent.findUniqueOrThrow({
        where: { source_externalId: { source: input.source, externalId: input.externalId } },
      });
      return { event, isNew: count === 1 };
    },

    markProcessed(id: string, tx: DbClient = db) {
      return tx.webhookEvent.update({
        where: { id },
        data: { status: "PROCESSED", processedAt: new Date(), error: null },
      });
    },

    markIgnored(id: string, tx: DbClient = db) {
      return tx.webhookEvent.update({
        where: { id },
        data: { status: "IGNORED", processedAt: new Date() },
      });
    },

    markFailed(id: string, error: string, tx: DbClient = db) {
      return tx.webhookEvent.update({ where: { id }, data: { status: "FAILED", error } });
    },
  };
}

export type WebhookEventRepository = ReturnType<typeof createWebhookEventRepository>;
