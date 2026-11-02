import { z } from "zod";
import {
  currencySchema,
  devicePlatformSchema,
  esimStatusSchema,
  fulfilmentStatusSchema,
  orderItemTypeSchema,
  orderStatusSchema,
  userRoleSchema,
} from "./enums.ts";

// ── /me ──────────────────────────────────────────────────────────────────────

export const meSchema = z.object({
  id: z.string(),
  email: z.string(),
  emailVerified: z.boolean(),
  name: z.string().nullable(),
  image: z.string().nullable(),
  role: userRoleSchema,
  locale: z.string(),
  preferredCurrency: currencySchema,
  createdAt: z.iso.datetime(),
});
export type Me = z.infer<typeof meSchema>;

export const updateMeBodySchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    locale: z
      .string()
      .regex(/^[a-z]{2}(-[A-Z]{2})?$/, "use a language tag like 'en' or 'de-CH'")
      .optional(),
    preferredCurrency: currencySchema.optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "provide at least one field");
export type UpdateMeBody = z.infer<typeof updateMeBodySchema>;

// ── Devices (push tokens) ────────────────────────────────────────────────────

export const registerDeviceBodySchema = z.object({
  token: z.string().trim().min(10).max(500),
  platform: devicePlatformSchema,
});
export type RegisterDeviceBody = z.infer<typeof registerDeviceBodySchema>;

export const deviceTokenParamsSchema = z.object({ token: z.string().min(1) });

export const deviceSchema = z.object({
  token: z.string(),
  platform: devicePlatformSchema,
  lastSeenAt: z.iso.datetime(),
});
export type Device = z.infer<typeof deviceSchema>;

// ── Orders ───────────────────────────────────────────────────────────────────

export const orderItemSchema = z.object({
  id: z.string(),
  planId: z.string(),
  type: orderItemTypeSchema,
  targetEsimId: z.string().nullable(),
  planName: z.string(),
  dataMb: z.number().int().nullable(),
  validityDays: z.number().int(),
  unitPriceMinor: z.number().int(),
  status: fulfilmentStatusSchema,
  esimId: z.string().nullable(),
});
export type OrderItemDto = z.infer<typeof orderItemSchema>;

export const orderSchema = z.object({
  id: z.string(),
  orderNumber: z.string(),
  status: orderStatusSchema,
  email: z.string(),
  currency: currencySchema,
  subtotalMinor: z.number().int(),
  discountMinor: z.number().int(),
  totalMinor: z.number().int(),
  refundedMinor: z.number().int(),
  createdAt: z.iso.datetime(),
  paidAt: z.iso.datetime().nullable(),
  completedAt: z.iso.datetime().nullable(),
  items: z.array(orderItemSchema),
});
export type OrderDto = z.infer<typeof orderSchema>;

// ── eSIMs ────────────────────────────────────────────────────────────────────

export const esimSchema = z.object({
  id: z.string(),
  status: esimStatusSchema,
  iccid: z.string(),
  planName: z.string(),
  orderId: z.string(),
  dataTotalMb: z.number().int().nullable(),
  dataUsedMb: z.number().int(),
  expiresAt: z.iso.datetime().nullable(),
  installedAt: z.iso.datetime().nullable(),
  activatedAt: z.iso.datetime().nullable(),
  lastUsageSyncAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type EsimDto = z.infer<typeof esimSchema>;

/** Everything a device needs to install the eSIM: QR (from lpaString) or one-tap links. */
export const esimInstallationSchema = z.object({
  lpaString: z.string(),
  smdpAddress: z.string(),
  activationCode: z.string(),
  qrCodeUrl: z.string().nullable(),
  /** iOS 17.4+ universal link that opens the eSIM installer directly. */
  iosInstallUrl: z.string(),
  /** Android equivalent (Android 10+, carrier support varies). */
  androidInstallUrl: z.string(),
});

export const esimDetailSchema = esimSchema.extend({ installation: esimInstallationSchema });
export type EsimDetailDto = z.infer<typeof esimDetailSchema>;
