import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));

export const signUpSchema = z
  .object({
    email,
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
    name: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    email,
    // No length rules here: a login must never reveal the password policy.
    password: z.string().min(1).max(128),
  })
  .strict();
