import { z } from "zod";
import { paginationQuerySchema } from "./api.ts";
import {
  currencySchema,
  fulfilmentStatusSchema,
  orderItemTypeSchema,
  orderStatusSchema,
} from "./enums.ts";

export const checkoutItemSchema = z
  .object({
    planId: z.string().min(1),
    type: orderItemTypeSchema.default("NEW_ESIM"),
    targetEsimId: z.string().min(1).optional(),
  })
  .superRefine((item, ctx) => {
    if (item.type === "TOP_UP" && !item.targetEsimId) {
      ctx.addIssue({ code: "custom", path: ["targetEsimId"], message: "required for TOP_UP" });
    }
    if (item.type === "NEW_ESIM" && item.targetEsimId) {
      ctx.addIssue({ code: "custom", path: ["targetEsimId"], message: "only allowed for TOP_UP" });
    }
  });
export type CheckoutItem = z.output<typeof checkoutItemSchema>;

const couponCode = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .transform((code) => code.toUpperCase());

export const checkoutBodySchema = z.object({
  items: z.array(checkoutItemSchema).min(1).max(10),
  currency: currencySchema,
  couponCode: couponCode.optional(),
  /** Receipt and eSIM delivery address. Also the key for guest order lookup. */
  email: z.email().transform((email) => email.toLowerCase()),
});
export type CheckoutBody = z.output<typeof checkoutBodySchema>;

export const checkoutResultSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string(),
  /** Pass to Stripe.js / the mobile PaymentSheet to confirm the payment. */
  clientSecret: z.string(),
  currency: currencySchema,
  totalMinor: z.number().int(),
});
export type CheckoutResult = z.infer<typeof checkoutResultSchema>;

export const validateCouponBodySchema = z.object({
  code: couponCode,
  currency: currencySchema,
  items: z.array(checkoutItemSchema).min(1).max(10),
});

export const couponQuoteSchema = z.object({
  code: z.string(),
  subtotalMinor: z.number().int(),
  discountMinor: z.number().int(),
  totalMinor: z.number().int(),
  currency: currencySchema,
});
export type CouponQuote = z.infer<typeof couponQuoteSchema>;

// ── Guest order status ───────────────────────────────────────────────────────

export const orderNumberParamsSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^R66-[0-9A-Z]{6,12}$/, "not an order number"),
});

export const guestOrderStatusQuerySchema = z.object({
  email: z.email().transform((email) => email.toLowerCase()),
});

export const guestOrderStatusSchema = z.object({
  orderNumber: z.string(),
  status: orderStatusSchema,
  currency: currencySchema,
  totalMinor: z.number().int(),
  createdAt: z.iso.datetime(),
  items: z.array(
    z.object({ planName: z.string(), type: orderItemTypeSchema, status: fulfilmentStatusSchema }),
  ),
});
export type GuestOrderStatus = z.infer<typeof guestOrderStatusSchema>;

// ── Admin ────────────────────────────────────────────────────────────────────

export const adminOrdersQuerySchema = paginationQuerySchema.extend({
  status: orderStatusSchema.optional(),
});

export const adminRefundBodySchema = z.object({
  reason: z.string().trim().max(500).optional(),
});
