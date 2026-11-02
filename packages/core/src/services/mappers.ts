import type { DeviceToken, User } from "@route66/db";
import type { Device, EsimDetailDto, EsimDto, Me, OrderDto } from "@route66/shared";
import type { EsimDetail, OrderDetail } from "../repositories/index.ts";

/** DB rows → API DTOs. The only place that decides what leaves the server. */

const iso = (date: Date) => date.toISOString();
const isoOrNull = (date: Date | null) => (date ? date.toISOString() : null);

export function toMe(user: User): Me {
  return {
    id: user.id,
    email: user.email,
    emailVerified: user.emailVerified,
    name: user.name,
    image: user.image,
    role: user.role,
    locale: user.locale,
    preferredCurrency: user.preferredCurrency,
    createdAt: iso(user.createdAt),
  };
}

export function toDevice(device: DeviceToken): Device {
  return { token: device.token, platform: device.platform, lastSeenAt: iso(device.lastSeenAt) };
}

export function toOrder(order: OrderDetail): OrderDto {
  const refundedMinor = order.payments
    .flatMap((payment) => payment.refunds)
    .filter((refund) => refund.status !== "FAILED")
    .reduce((sum, refund) => sum + refund.amountMinor, 0);

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    email: order.email,
    currency: order.currency,
    subtotalMinor: order.subtotalMinor,
    discountMinor: order.discountMinor,
    totalMinor: order.totalMinor,
    refundedMinor,
    createdAt: iso(order.createdAt),
    paidAt: isoOrNull(order.paidAt),
    completedAt: isoOrNull(order.completedAt),
    items: order.items.map((item) => ({
      id: item.id,
      planId: item.planId,
      type: item.type,
      targetEsimId: item.targetEsimId,
      planName: item.planName,
      dataMb: item.dataMb,
      validityDays: item.validityDays,
      unitPriceMinor: item.unitPriceMinor,
      status: item.status,
      esimId: item.esim?.id ?? null,
    })),
  };
}

export function toEsim(esim: EsimDetail): EsimDto {
  return {
    id: esim.id,
    status: esim.status,
    iccid: esim.iccid,
    planName: esim.orderItem.planName,
    orderId: esim.orderItem.orderId,
    dataTotalMb: esim.dataTotalMb,
    dataUsedMb: esim.dataUsedMb,
    expiresAt: isoOrNull(esim.expiresAt),
    installedAt: isoOrNull(esim.installedAt),
    activatedAt: isoOrNull(esim.activatedAt),
    lastUsageSyncAt: isoOrNull(esim.lastUsageSyncAt),
    createdAt: iso(esim.createdAt),
  };
}

export function toEsimDetail(esim: EsimDetail): EsimDetailDto {
  const carddata = encodeURIComponent(esim.lpaString);
  return {
    ...toEsim(esim),
    installation: {
      lpaString: esim.lpaString,
      smdpAddress: esim.smdpAddress,
      activationCode: esim.activationCode,
      qrCodeUrl: esim.qrCodeUrl,
      iosInstallUrl: `https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=${carddata}`,
      androidInstallUrl: `https://esimsetup.android.com/esim_qrcode_provisioning?carddata=${carddata}`,
    },
  };
}
