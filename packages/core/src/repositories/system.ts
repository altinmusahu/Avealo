import type { Db } from "@route66/db";

export function createSystemRepository(db: Db) {
  return {
    async ping() {
      await db.$queryRaw`SELECT 1`;
    },
  };
}
