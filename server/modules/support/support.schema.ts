import { z } from "zod";

export const SUPPORT_TOPICS = ["before-buying", "installing", "no-connection", "billing", "other"] as const;

export const contactSchema = z
  .object({
    topic: z.enum(SUPPORT_TOPICS, "Choose what your message is about"),
    name: z.string().trim().min(1, "Enter your name").max(100),
    email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
    orderNumber: z
      .string()
      .trim()
      .toUpperCase()
      .refine((value) => value === "" || /^AV-\d{4,8}$/.test(value), "Order numbers look like AV-10482")
      .transform((value) => value || undefined)
      .optional(),
    message: z
      .string()
      .trim()
      .min(10, "Tell us a little more (at least 10 characters)")
      .max(5000, "Keep it under 5,000 characters"),
  })
  .strict();
