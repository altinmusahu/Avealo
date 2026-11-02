import type { Currency, Db, DbClient } from "@route66/db";

export function createUserRepository(db: Db) {
  return {
    findById(id: string, tx: DbClient = db) {
      return tx.user.findUnique({ where: { id } });
    },

    findByEmail(email: string, tx: DbClient = db) {
      return tx.user.findUnique({ where: { email: email.toLowerCase() } });
    },

    updateProfile(
      id: string,
      data: { name?: string; locale?: string; preferredCurrency?: Currency },
      tx: DbClient = db,
    ) {
      return tx.user.update({ where: { id }, data });
    },

    setStripeCustomerId(id: string, stripeCustomerId: string, tx: DbClient = db) {
      return tx.user.update({ where: { id }, data: { stripeCustomerId } });
    },
  };
}

export type UserRepository = ReturnType<typeof createUserRepository>;
