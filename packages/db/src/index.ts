import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "./generated/prisma/client.ts";

export * from "./generated/prisma/client.ts";

export function createDb(connectionString: string, options: { max?: number } = {}) {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString, max: options.max ?? 10 }),
  });
}

export type Db = ReturnType<typeof createDb>;

/** A client usable both outside and inside `db.$transaction(async (tx) => …)`. */
export type DbClient = Db | Prisma.TransactionClient;
