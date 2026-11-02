import type { Db, DbClient, DevicePlatform } from "@route66/db";

export function createDeviceTokenRepository(db: Db) {
  return {
    /** A push token belongs to one device; if another account signs in on it, it moves over. */
    upsert(input: { userId: string; token: string; platform: DevicePlatform }, tx: DbClient = db) {
      const now = new Date();
      return tx.deviceToken.upsert({
        where: { token: input.token },
        create: { ...input, lastSeenAt: now },
        update: { userId: input.userId, platform: input.platform, lastSeenAt: now },
      });
    },

    /** Returns how many rows were removed (0 when the token is not this user's). */
    async deleteForUser(userId: string, token: string, tx: DbClient = db) {
      const { count } = await tx.deviceToken.deleteMany({ where: { userId, token } });
      return count;
    },

    listForUser(userId: string, tx: DbClient = db) {
      return tx.deviceToken.findMany({ where: { userId }, orderBy: { lastSeenAt: "desc" } });
    },

    deleteTokens(tokens: string[], tx: DbClient = db) {
      return tx.deviceToken.deleteMany({ where: { token: { in: tokens } } });
    },
  };
}

export type DeviceTokenRepository = ReturnType<typeof createDeviceTokenRepository>;
