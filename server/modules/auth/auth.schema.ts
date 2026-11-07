import { z } from "zod";
import { Currency } from "@/lib/generated/prisma/enums";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));

export const signUpSchema = z
  .object({
    email,
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
    name: z.string().trim().min(1, "Enter your name").max(100).optional(),
    preferredCurrency: z.enum(Currency).default(Currency.EUR),
    acceptTerms: z.literal(true, "You need to accept the Terms and Privacy Policy"),
  })
  .strict();

export const loginSchema = z
  .object({
    email,
    // No length rules here: a login must never reveal the password policy.
    password: z.string().min(1, "Enter your password").max(128),
    /** false → the cookie ends with the browser session and the session lasts a day. */
    rememberMe: z.boolean().default(true),
  })
  .strict();

/** Admin panel sign-in: no "remember me" — admin sessions always end with the browser. */
export const adminLoginSchema = loginSchema.omit({ rememberMe: true });

export const verifyEmailSchema = z
  .object({
    code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  })
  .strict();
