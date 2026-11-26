import type { z } from "zod";
import type { User } from "@/lib/generated/prisma/client";
import type { listUsersQuery, updateProfileSchema, updateUserSchema } from "./user.schema";

/** The user shape that leaves the server — never includes credentials. */
export type PublicUser = Pick<
  User,
  | "id"
  | "email"
  | "emailVerified"
  | "name"
  | "firstName"
  | "lastName"
  | "phoneNumber"
  | "image"
  | "role"
  | "locale"
  | "preferredCurrency"
  | "createdAt"
>;

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuery>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

/** Everything the repository may write on a user, across profile, admin and auth flows. */
export type UserChanges = Partial<
  Pick<User, "name" | "firstName" | "lastName" | "phoneNumber" | "locale" | "preferredCurrency" | "role" | "emailVerified">
>;
