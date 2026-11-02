import type { Db, DbClient, Prisma } from "@route66/db";

export function createCouponRepository(db: Db) {
  return {
    findByCode(code: string, tx: DbClient = db) {
      return tx.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
    },

    findById(id: string, tx: DbClient = db) {
      return tx.coupon.findUnique({ where: { id } });
    },

    list(tx: DbClient = db) {
      return tx.coupon.findMany({ orderBy: { createdAt: "desc" } });
    },

    create(data: Prisma.CouponCreateInput, tx: DbClient = db) {
      return tx.coupon.create({ data: { ...data, code: data.code.trim().toUpperCase() } });
    },

    update(id: string, data: Prisma.CouponUpdateInput, tx: DbClient = db) {
      return tx.coupon.update({ where: { id }, data });
    },

    /**
     * Counts one redemption unless the cap is already reached. Returns false when
     * the coupon ran out between checkout and payment (the order still stands).
     */
    async redeem(id: string, tx: DbClient = db) {
      const updated = await tx.$executeRaw`
        UPDATE coupons SET "timesRedeemed" = "timesRedeemed" + 1
        WHERE id = ${id} AND ("maxRedemptions" IS NULL OR "timesRedeemed" < "maxRedemptions")`;
      return updated === 1;
    },
  };
}

export type CouponRepository = ReturnType<typeof createCouponRepository>;
