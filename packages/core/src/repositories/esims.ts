import type { Db, DbClient, EsimStatus, Prisma } from "@route66/db";
import type { PaginationQuery } from "@route66/shared";
import { pageArgs, toPage } from "./pagination.ts";

const esimDetail = {
  orderItem: { select: { planId: true, planName: true, orderId: true } },
} satisfies Prisma.EsimInclude;

export type EsimDetail = Prisma.EsimGetPayload<{ include: typeof esimDetail }>;

export function createEsimRepository(db: Db) {
  return {
    create(data: Prisma.EsimUncheckedCreateInput, tx: DbClient = db) {
      return tx.esim.create({ data, include: esimDetail });
    },

    findById(id: string, tx: DbClient = db): Promise<EsimDetail | null> {
      return tx.esim.findUnique({ where: { id }, include: esimDetail });
    },

    findByIdForUser(id: string, userId: string, tx: DbClient = db): Promise<EsimDetail | null> {
      return tx.esim.findFirst({ where: { id, userId }, include: esimDetail });
    },

    findByOrderItemId(orderItemId: string, tx: DbClient = db) {
      return tx.esim.findUnique({ where: { orderItemId }, include: esimDetail });
    },

    findByProviderRef(providerId: string, providerEsimRef: string, tx: DbClient = db) {
      return tx.esim.findUnique({
        where: { providerId_providerEsimRef: { providerId, providerEsimRef } },
        include: esimDetail,
      });
    },

    async listForUser(userId: string, page: PaginationQuery, tx: DbClient = db) {
      const rows = await tx.esim.findMany({
        where: { userId },
        include: esimDetail,
        ...pageArgs(page),
      });
      return toPage(rows, page.limit);
    },

    /** eSIMs whose usage should be polled, oldest-synced first. */
    listForUsageSync(limit: number, tx: DbClient = db) {
      return tx.esim.findMany({
        where: { status: { in: ["INSTALLED", "ACTIVE"] } },
        orderBy: [{ lastUsageSyncAt: { sort: "asc", nulls: "first" } }, { id: "asc" }],
        include: { provider: true, user: { select: { id: true, email: true, locale: true } } },
        take: limit,
      });
    },

    update(id: string, data: Prisma.EsimUncheckedUpdateInput, tx: DbClient = db) {
      return tx.esim.update({ where: { id }, data, include: esimDetail });
    },

    /** Marks every eSIM past its expiry date as EXPIRED. Returns how many changed. */
    async expireDue(now: Date, tx: DbClient = db) {
      const { count } = await tx.esim.updateMany({
        where: {
          status: { in: ["READY", "INSTALLED", "ACTIVE", "DEPLETED"] },
          expiresAt: { lte: now },
        },
        data: { status: "EXPIRED" },
      });
      return count;
    },

    setStatus(id: string, status: EsimStatus, tx: DbClient = db) {
      return tx.esim.update({ where: { id }, data: { status } });
    },

    /** Gives a newly verified account the eSIMs bought through its guest orders. */
    async attachToUser(userId: string, orderIds: string[], tx: DbClient = db) {
      if (orderIds.length === 0) return 0;
      const { count } = await tx.esim.updateMany({
        where: { userId: null, orderItem: { orderId: { in: orderIds } } },
        data: { userId },
      });
      return count;
    },
  };
}

export type EsimRepository = ReturnType<typeof createEsimRepository>;
