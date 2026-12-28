import { z } from "zod";
import { CURRENCIES } from "@/lib/currency";
import { UserRole } from "@/lib/generated/prisma/enums";
import { LOCALES } from "@/lib/i18n/config";
import { paginationQuery } from "@/server/core/pagination";

export const userIdParams = z.object({
  id: z.string().min(1),
});

/** Fields a user may change on their own profile. */
export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(1).max(100).nullable(),
    nameParts: z.object({
      firstName: z.string().trim().max(100),
      lastName: z.string().trim().max(100),
    }).strict().refine(({ firstName, lastName }) => [firstName, lastName].filter(Boolean).join(" ").length <= 100,
      "Use at most 100 characters for your full name."),
    phoneNumber: z.string().trim().max(32).regex(/^\+?[\d\s().-]+$/, "Enter a valid phone number.")
      .refine((value) => /^\d{4,15}$/.test(value.replace(/\D/g, "")), "Enter a number with 4 to 15 digits.").nullable(),
    locale: z.enum(LOCALES, { error: `Use one of the supported languages: ${LOCALES.join(", ")}` }),
    preferredCurrency: z.enum(CURRENCIES),
  })
  .partial()
  .strict();

/** Start an email change: a code goes to the new address. */
export const changeEmailSchema = z
  .object({
    email: z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address")),
  })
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
