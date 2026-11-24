import "server-only";
import { Prisma, type PrismaClient } from "@/lib/generated/prisma/client";
import { ConflictError } from "@/server/core/errors";

/** The next sequential order number: AV-10001, AV-10002, … */
async function nextOrderNumber(db: PrismaClient) {
  const [row] = await db.$queryRaw<{ max: number | null }[]>`
    SELECT MAX(CAST(SUBSTRING("orderNumber" FROM 4) AS INTEGER)) AS max
    FROM orders
    WHERE "orderNumber" ~ '^AV-[0-9]{1,9}$'`;
  return `AV-${Math.max(10_000, Number(row?.max ?? 0)) + 1}`;
}

/**
 * Creates an order with the next order number. Two orders created at the same
 * moment can pick the same number; the loser of the unique constraint retries.
 */
export async function createWithOrderNumber<T>(db: PrismaClient, create: (orderNumber: string) => Promise<T>) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await create(await nextOrderNumber(db));
    } catch (err) {
      const duplicate = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
      if (!duplicate || attempt === 2) throw err;
    }
  }
  throw new ConflictError("Couldn’t allocate an order number — try again");
}
