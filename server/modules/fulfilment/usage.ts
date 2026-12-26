import "server-only";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { EsimStatus } from "@/lib/generated/prisma/enums";
import type { KeepgoClient } from "@/server/modules/keepgo/client";
import { KeepgoError, maskIccid } from "@/server/modules/keepgo/errors";
import { keepgoDate, lineUsageSchema, type LineDetails, type LineUsage } from "@/server/modules/keepgo/schemas";
import type { KeepgoEvent } from "@/server/modules/keepgo/webhook";
import type { DeliveryMailer } from "./delivery";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/** Matches Keepgo's own low-data event. */
const LOW_DATA_MB = 100;

const esimSelect = {
  id: true,
  iccid: true,
  status: true,
  dataTotalMb: true,
  blockedAt: true,
  usageAt: true,
  lowDataKey: true,
  orderItem: { select: { plan: { select: { dataMb: true, validityDays: true } } } },
} satisfies Prisma.EsimSelect;
type EsimRow = Prisma.EsimGetPayload<{ select: typeof esimSelect }>;

/** Keepgo's line and data-package states → ours. */
function statusFrom(usage: LineUsage): EsimStatus {
  const packages = usage.data_bundles.map((bundle) => bundle.status.toLowerCase());
  const usable = packages.some((status) => status !== "finished" && status !== "expired");
  if (packages.length > 0 && !usable) return packages.includes("finished") ? EsimStatus.DEPLETED : EsimStatus.EXPIRED;
  const line = usage.status.toLowerCase();
  if (line === "deactivated") return EsimStatus.EXPIRED;
  return line === "activated" || packages.includes("active") ? EsimStatus.ACTIVE : EsimStatus.READY;
}

/** Keeps each eSIM's status, data and expiry in step with Keepgo, from webhooks and regular reads. */
export class UsageService {
  constructor(
    private readonly db: PrismaClient,
    private readonly keepgo: KeepgoClient,
    private readonly mailer: DeliveryMailer,
  ) {}

  /**
   * Applies a line's state as it was at `at`. Data older than what's already
   * saved is dropped, so webhooks arriving out of order can't turn usage back.
   */
  async apply(esim: EsimRow, usage: LineUsage, at: Date, details?: LineDetails) {
    const packages = usage.data_bundles;
    const sum = (key: "allowed_usage_kb" | "remaining_usage_kb") =>
      packages.length ? packages.reduce((total, bundle) => total + Math.max(0, bundle[key] ?? 0), 0) : Math.max(0, usage[key] ?? 0);
    const allowedKb = sum("allowed_usage_kb");
    const remainingKb = sum("remaining_usage_kb");
    const unlimited = esim.dataTotalMb === null;
    const expiries = packages.flatMap((bundle) =>
      bundle.status.toLowerCase() === "active" ? (keepgoDate(bundle.expire_at)?.getTime() ?? []) : [],
    );
    const neverExpires = esim.orderItem.plan.validityDays === null;

    const { count } = await this.db.esim.updateMany({
      where: {
        id: esim.id,
        // Cancelled by an admin: stays that way whatever the network reports.
        status: { not: EsimStatus.CANCELLED },
        OR: [{ usageAt: null }, { usageAt: { lte: at } }],
      },
      data: {
        // Blocked by an admin: the line reads "deactivated", but the plan isn't over.
        ...(!(esim.blockedAt && usage.status.toLowerCase() === "deactivated") && { status: statusFrom(usage), statusAt: at }),
        usageAt: at,
        ...(allowedKb > 0 && {
          dataUsedMb: Math.max(0, Math.round((allowedKb - remainingKb) / 1024)),
          ...(!unlimited && { dataTotalMb: Math.round(allowedKb / 1024) }),
        }),
        ...(expiries.length > 0 && !neverExpires && { expiresAt: new Date(Math.max(...expiries)) }),
        ...(details && {
          syncedAt: at,
          ...(details.phone_number && { phoneNumber: details.phone_number }),
          ...(details.block_tier && { blockTier: details.block_tier }),
        }),
      },
    });
    if (count === 0) return false;
    if (!unlimited && allowedKb > 0 && remainingKb > 0) await this.lowData(esim, remainingKb / 1024, allowedKb / 1024);
    return true;
  }

  /** Emails once per threshold and refill: another refill makes a new key. */
  private async lowData(esim: Pick<EsimRow, "id" | "lowDataKey">, remainingMb: number, totalMb: number) {
    // A plan this small starts out "low"; the warning would arrive with the eSIM.
    if (remainingMb > LOW_DATA_MB || totalMb <= LOW_DATA_MB * 2) return;
    const refills = await this.db.fulfilment.count({ where: { kind: "TOP_UP", status: "FULFILLED", orderItem: { targetEsimId: esim.id } } });
    const key = `${LOW_DATA_MB}:${refills}`;
    const { count } = await this.db.esim.updateMany({
      where: { id: esim.id, OR: [{ lowDataKey: null }, { lowDataKey: { not: key } }] },
      data: { lowDataKey: key },
    });
    if (count === 0) return;
    try {
      await this.mailer.sendLowData(esim.id, remainingMb);
    } catch (error) {
      await this.db.esim.updateMany({ where: { id: esim.id, lowDataKey: key }, data: { lowDataKey: esim.lowDataKey } });
      throw error;
    }
  }

  /** From Keepgo's webhook. Returns false for events we don't act on. */
  async handleEvent(event: KeepgoEvent): Promise<boolean> {
    const at = new Date(event.timestamp);
    const iccid = typeof event.data.iccid === "string" || typeof event.data.iccid === "number" ? String(event.data.iccid) : null;
    const esim = iccid ? await this.db.esim.findUnique({ where: { iccid }, select: esimSelect }) : null;

    switch (event.event) {
      case "simcard.usage.changed": {
        if (!esim) return false; // A line that wasn't bought through the shop.
        const usage = lineUsageSchema.parse(event.data);
        await this.apply(esim, usage, at);
        return true;
      }
      case "simcard.usage.low_data": {
        if (!esim) return false;
        const remaining = Number(event.data.remaining_data_mb);
        const current = esim.usageAt === null || esim.usageAt <= at;
        if (current && esim.dataTotalMb !== null && Number.isFinite(remaining)) await this.lowData(esim, remaining, esim.dataTotalMb);
        return true;
      }
      case "simcard.status.changed":
        if (!esim) return false;
        // Read the line itself rather than piece its state together from single changes.
        await this.db.esim.update({ where: { id: esim.id }, data: { nextSyncAt: new Date() } });
        return true;
      case "bundle.added":
      case "bundle.removed":
        await this.db.workerState.updateMany({ where: { key: "job:catalogue" }, data: { lockedUntil: null } });
        return true;
      default:
        return false;
    }
  }

  /** Reads one line from Keepgo now, for the worker and the admin's "Refresh". */
  async refresh(esimId: string) {
    const esim = await this.db.esim.findUnique({ where: { id: esimId }, select: esimSelect });
    if (!esim) return false;
    const at = new Date();
    const details = await this.keepgo.getLine(esim.iccid);
    return this.apply(esim, details, at, details);
  }

  /** Refreshes the eSIMs that are due: running ones often, others now and then. */
  async refreshDue(limit = 15) {
    const due = await this.db.esim.findMany({
      where: { nextSyncAt: { lte: new Date() }, provider: { slug: "keepgo" }, status: { not: EsimStatus.CANCELLED } },
      orderBy: { nextSyncAt: "asc" },
      take: limit,
      select: { id: true, iccid: true, status: true, nextSyncAt: true, createdAt: true },
    });
    for (const esim of due) {
      const finished = esim.status === EsimStatus.EXPIRED || esim.status === EsimStatus.DEPLETED;
      const wait = esim.status === EsimStatus.ACTIVE ? 30 * MINUTE : finished ? 24 * HOUR : 3 * HOUR;
      const { count } = await this.db.esim.updateMany({
        where: { id: esim.id, nextSyncAt: esim.nextSyncAt },
        data: { nextSyncAt: new Date(Date.now() + wait) },
      });
      if (count === 0) continue;
      try {
        await this.refresh(esim.id);
      } catch (error) {
        console.error(`[usage] ${maskIccid(esim.iccid)}: ${(error as Error).message}`);
        // Keepgo is limiting or down: leave the rest for the next round.
        if (error instanceof KeepgoError && (error.status === null || error.status === 429 || error.status >= 500)) return;
      }
    }
  }
}
