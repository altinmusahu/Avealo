import "server-only";
import type { DbClient } from "@/lib/db";

/** Pricing rules and alert settings; the defaults apply until an admin saves some. */
export async function getSettings(db: DbClient) {
  const row = await db.shopSettings.findUnique({ where: { id: "default" } });
  return {
    markupBps: row?.markupBps ?? 2000,
    paymentFeeBps: row?.paymentFeeBps ?? 0,
    paymentFeeMinor: row?.paymentFeeMinor ?? 0,
    lowBalanceMinor: row?.lowBalanceMinor ?? 5000,
    alertEmail: row?.alertEmail ?? null,
  };
}
export type ShopSettings = Awaited<ReturnType<typeof getSettings>>;
