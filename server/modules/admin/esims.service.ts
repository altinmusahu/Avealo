import "server-only";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { ADMIN_PAGE_SIZE, contains, pageArgs, planSummarySelect } from "./admin.shared";
import type { EsimsQuery } from "./admin.schema";

export class AdminEsimsService {
  constructor(private readonly db: PrismaClient) {}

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
}
