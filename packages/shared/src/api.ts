import { z } from "zod";

/** Cursor pagination used by every list endpoint. */
export const paginationQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const pageMetaSchema = z.object({
  nextCursor: z.string().nullable(),
});
export type PageMeta = z.infer<typeof pageMetaSchema>;

/** Envelope of a successful response: `{ data }`, plus `meta` on paginated lists. */
export function dataEnvelope<T extends z.ZodType>(data: T) {
  return z.object({ data });
}

export function pageEnvelope<T extends z.ZodType>(item: T) {
  return z.object({ data: z.array(item), meta: pageMetaSchema });
}

export const idParamsSchema = z.object({ id: z.string().min(1) });
