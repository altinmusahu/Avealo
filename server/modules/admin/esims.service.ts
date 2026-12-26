import "server-only";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { SupplierRefundStatus } from "@/lib/generated/prisma/enums";
import { ConflictError, NotFoundError } from "@/server/core/errors";
import { KEEPGO_PROVIDER } from "@/server/modules/catalogue/import";
import type { UsageService } from "@/server/modules/fulfilment/usage";
import type { KeepgoClient } from "@/server/modules/keepgo/client";
import { KeepgoError } from "@/server/modules/keepgo/errors";
import { ADMIN_PAGE_SIZE, contains, pageArgs, planSummarySelect } from "./admin.shared";
import type { EsimActionInput, EsimsQuery, SupplierRefundInput } from "./admin.schema";

export class AdminEsimsService {
  constructor(
    private readonly db: PrismaClient,
    private readonly keepgo: KeepgoClient,
    private readonly usage: UsageService,
  ) {}

  private where({ q, provider }: EsimsQuery): Prisma.EsimWhereInput {
    const search = q?.trim();
    const iccid = search?.replace(/\s+/g, "");
    return {
      AND: [
        provider ? { provider: { slug: provider } } : {},
        search
          ? {
              OR: [
                { iccid: { contains: iccid } },
                { user: { email: contains(search) } },
                { orderItem: { order: { email: contains(search) } } },
                { orderItem: { order: { orderNumber: contains(search) } } },
              ],
            }
          : {},
      ],
    };
  }

  async list(query: EsimsQuery) {
    const base = this.where(query);
    const where = query.status ? { AND: [base, { status: query.status }] } : base;
    const [rows, total, statusCounts, providers] = await Promise.all([
      this.db.esim.findMany({
        where,
        orderBy: { createdAt: "desc" },
        ...pageArgs(query.page),
        select: {
          id: true,
          iccid: true,
          status: true,
          dataTotalMb: true,
          dataUsedMb: true,
          expiresAt: true,
          blockTier: true,
          blockedAt: true,
          syncedAt: true,
          supplierRefunds: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, status: true, keepgoRefundId: true } },
          user: { select: { email: true } },
          provider: { select: { name: true, slug: true } },
          orderItem: {
            select: {
              plan: { select: planSummarySelect },
              order: { select: { id: true, orderNumber: true, email: true } },
            },
          },
        },
      }),
      this.db.esim.count({ where }),
      this.db.esim.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
      this.db.provider.findMany({ select: { slug: true, name: true }, orderBy: { name: "asc" } }),
    ]);

    const counts: Record<string, number> = {};
    let all = 0;
    for (const row of statusCounts) {
      counts[row.status] = row._count._all;
      all += row._count._all;
    }
    counts.ALL = all;

    return { rows, total, page: query.page, pageSize: ADMIN_PAGE_SIZE, counts, providers };
  }

  // ─── Actions at Keepgo ──────────────────────────────────────────────────

  async act(id: string, input: EsimActionInput) {
    const esim = await this.db.esim.findUnique({
      where: { id },
      select: { id: true, iccid: true, blockTier: true, blockedAt: true, provider: { select: { slug: true } } },
    });
    if (!esim) throw new NotFoundError("eSIM");
    if (esim.provider.slug !== KEEPGO_PROVIDER.slug) throw new ConflictError("This eSIM is from the previous supplier and can’t be managed here");

    switch (input.action) {
      case "refresh":
        await this.usage.refresh(id);
        return { refreshed: true };
      case "block":
        if (!canBlock(esim)) throw new ConflictError("This eSIM’s network can’t block and restore it");
        if (esim.blockedAt) throw new ConflictError("This eSIM is already blocked");
        await this.keepgo.blockLine(esim.iccid, input.reason);
        await this.db.esim.update({ where: { id }, data: { blockedAt: new Date() } });
        return { blocked: true };
      case "restore":
        if (!canBlock(esim) || !esim.blockedAt) throw new ConflictError("This eSIM isn’t blocked");
        await this.keepgo.restoreLine(esim.iccid);
        await this.db.esim.update({ where: { id }, data: { blockedAt: null, nextSyncAt: new Date() } });
        return { restored: true };
      case "supplier-refund":
        return this.requestSupplierRefund(esim, input);
    }
  }

  /** Asks Keepgo for our money back. Separate from refunding the customer, and reviewed by Keepgo by hand. */
  private async requestSupplierRefund(esim: { id: string; iccid: string }, input: { reason: string; installed: boolean }) {
    const open = await this.db.supplierRefund.findFirst({
      where: { esimId: esim.id, status: { not: SupplierRefundStatus.REJECTED } },
      select: { id: true },
    });
    if (open) throw new ConflictError("Keepgo has already been asked to refund this eSIM");
    // Saved first, so a request whose answer got lost isn't sent a second time.
    const claim = await this.db.supplierRefund.create({ data: { esimId: esim.id, reason: input.reason }, select: { id: true } });
    try {
      const { refund_id } = await this.keepgo.requestRefund(esim.iccid, input.reason, input.installed);
      await this.db.supplierRefund.update({ where: { id: claim.id }, data: { keepgoRefundId: refund_id } });
      return { requested: true };
    } catch (error) {
      if (error instanceof KeepgoError && error.status !== null && error.status < 500) {
        await this.db.supplierRefund.update({ where: { id: claim.id }, data: { status: SupplierRefundStatus.REJECTED, note: error.message } });
      } else {
        await this.db.supplierRefund.update({ where: { id: claim.id }, data: { note: "No clear answer from Keepgo; check with their support" } });
      }
      throw error;
    }
  }

  /** Keepgo doesn't report how a refund ended, so an admin records it. */
  async updateSupplierRefund(id: string, input: SupplierRefundInput) {
    await this.db.supplierRefund.update({ where: { id }, data: input });
    return { updated: true };
  }
}

export const canBlock = (esim: { blockTier: string | null }) => esim.blockTier === "block_and_restore";
