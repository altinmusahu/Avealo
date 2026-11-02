import { z } from "zod";
import { Currency, UserRole } from "@/lib/generated/prisma/enums";
import { paginationQuery } from "@/server/core/pagination";

export const userIdParams = z.object({
  id: z.string().min(1),
});

/** Fields a user may change on their own profile. */
export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(100).nullable(),
    locale: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/, "Use a locale like 'en' or 'de-CH'"),
    preferredCurrency: z.enum(Currency),
  })
  .partial()
  .strict();

export const listUsersQuery = paginationQuery.extend({
  search: z.string().trim().min(1).optional(),
  role: z.enum(UserRole).optional(),
});

/** Fields only an admin may change. */
export const updateUserSchema = z
  .object({
    role: z.enum(UserRole),
  })
  .strict();
