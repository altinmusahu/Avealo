import type { PageMeta, PaginationQuery } from "@route66/shared";

export type Page<T> = { items: T[]; meta: PageMeta };

/**
 * Prisma args for cursor pagination over a stable `createdAt desc, id desc` order.
 * Fetches one extra row to know whether another page exists.
 */
export function pageArgs({ cursor, limit }: PaginationQuery) {
  return {
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
  };
}

export function toPage<T extends { id: string }>(rows: T[], limit: number): Page<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, meta: { nextCursor: hasMore ? (items.at(-1)?.id ?? null) : null } };
}
