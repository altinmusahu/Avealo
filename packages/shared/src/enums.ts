import { z } from "zod";

/**
 * Mirrors of the Prisma enums. Kept here (not imported from Prisma) so the
 * mobile app can use them; a test in @route66/core keeps them in sync.
 */
export const CURRENCIES = ["EUR", "CHF", "USD", "GBP"] as const;
export const currencySchema = z.enum(CURRENCIES);
export type Currency = z.infer<typeof currencySchema>;

export const PLAN_TIERS = ["WEEKEND", "EXPLORER", "NOMAD"] as const;
export const planTierSchema = z.enum(PLAN_TIERS);
export type PlanTier = z.infer<typeof planTierSchema>;

export const PLAN_COVERAGES = ["COUNTRY", "REGIONAL", "GLOBAL"] as const;
export const planCoverageSchema = z.enum(PLAN_COVERAGES);
export type PlanCoverage = z.infer<typeof planCoverageSchema>;

export const USER_ROLES = ["CUSTOMER", "ADMIN"] as const;
export const userRoleSchema = z.enum(USER_ROLES);
export type UserRole = z.infer<typeof userRoleSchema>;

export const DEVICE_PLATFORMS = ["IOS", "ANDROID"] as const;
export const devicePlatformSchema = z.enum(DEVICE_PLATFORMS);
export type DevicePlatform = z.infer<typeof devicePlatformSchema>;

export const ORDER_STATUSES = [
  "PENDING",
  "PAID",
  "FULFILLING",
  "COMPLETED",
  "PARTIALLY_FAILED",
  "FAILED",
  "REFUNDED",
  "CANCELLED",
] as const;
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const ORDER_SOURCES = ["WEB", "IOS", "ANDROID"] as const;
export const orderSourceSchema = z.enum(ORDER_SOURCES);
export type OrderSource = z.infer<typeof orderSourceSchema>;

export const ORDER_ITEM_TYPES = ["NEW_ESIM", "TOP_UP"] as const;
export const orderItemTypeSchema = z.enum(ORDER_ITEM_TYPES);
export type OrderItemType = z.infer<typeof orderItemTypeSchema>;

export const FULFILMENT_STATUSES = ["PENDING", "PROCESSING", "SUCCEEDED", "FAILED"] as const;
export const fulfilmentStatusSchema = z.enum(FULFILMENT_STATUSES);
export type FulfilmentStatus = z.infer<typeof fulfilmentStatusSchema>;

export const PAYMENT_STATUSES = [
  "PENDING",
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
] as const;
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const ESIM_STATUSES = [
  "READY",
  "INSTALLED",
  "ACTIVE",
  "DEPLETED",
  "EXPIRED",
  "SUSPENDED",
] as const;
export const esimStatusSchema = z.enum(ESIM_STATUSES);
export type EsimStatus = z.infer<typeof esimStatusSchema>;
