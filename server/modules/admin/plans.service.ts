import "server-only";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { ConflictError, NotFoundError } from "@/server/core/errors";
import { repriceAll } from "@/server/modules/catalogue/import";
import { getSettings } from "@/server/modules/catalogue/settings";
import { CATALOGUE_JOB } from "@/server/modules/fulfilment/jobs";
import { contains, DAY_MS, pageArgs, paidOrderWhere } from "./admin.shared";
import type { PlansQuery, SettingsInput, UpdatePlanInput } from "./admin.schema";

const planRowSelect = {
  id: true,
  slug: true,
  tier: true,
  coverage: true,
  dataMb: true,
  validityDays: true,
  providerPackageCode: true,
  costMinor: true,
  isFeatured: true,
  archivedAt: true,
  withdrawnAt: true,
  destinationName: true,
  priceOverrideMinor: true,
  allowBelowCost: true,
  saleBlocked: true,
  bundle: { select: { id: true, name: true, markupBps: true, isActive: true, isEsim: true, kycRequired: true, syncedAt: true } },
  provider: { select: { name: true } },
  prices: { select: { currency: true, amountMinor: true } },
  _count: { select: { countries: true } },
  countries: {
    take: 1,
    select: { country: { select: { name: true, isoCode: true, region: { select: { name: true } } } } },
  },
} satisfies Prisma.PlanSelect;

export class AdminPlansService {
  constructor(private readonly db: PrismaClient) {}

  private where({ q, coverage, archived }: PlansQuery): Prisma.PlanWhereInput {
    const search = q?.trim();
    return {
      coverage,
      ...(archived
        ? { OR: [{ archivedAt: { not: null } }, { withdrawnAt: { not: null } }] }
        : { archivedAt: null, withdrawnAt: null, bundle: { isActive: true, isEsim: true } }),
      ...(search && {
        AND: {
          OR: [
          { destinationName: contains(search) },
          { bundle: { name: contains(search) } },
          { slug: contains(search) },
          { providerPackageCode: contains(search) },
          { countries: { some: { country: { name: contains(search) } } } },
          { countries: { some: { country: { isoCode: search.toUpperCase() } } } },
          ],
        },
      }),
    };
  }

  async list(query: PlansQuery) {
    const where = this.where(query);
    const [rows, total] = await Promise.all([
      this.db.plan.findMany({ where, select: planRowSelect, orderBy: [{ coverage: "asc" }, { slug: "asc" }], ...pageArgs(query.page, 50) }),
      this.db.plan.count({ where }),
    ]);
    return { rows, total, page: query.page, pageSize: 50 };
  }

  async get(id: string) {
    const plan = await this.db.plan.findUnique({ where: { id }, select: planRowSelect });
    if (!plan) return null;
    const sold = await this.db.orderItem.count({
      where: {
        planId: id,
        order: { AND: [{ createdAt: { gte: new Date(Date.now() - 30 * DAY_MS) } }, paidOrderWhere] },
      },
    });
    return { ...plan, soldLast30Days: sold };
  }

  settings() {
    return getSettings(this.db);
  }

  /** Saves the pricing rules and alert settings, and recalculates every price from them. */
  async updateSettings(input: SettingsInput) {
    await this.db.shopSettings.upsert({ where: { id: "default" }, create: { id: "default", ...input }, update: input });
    return { ...input, repriced: await repriceAll(this.db) };
  }

  /** Asks the worker to read Keepgo's bundles and costs again right away. */
  async requestSync() {
    await this.db.workerState.updateMany({ where: { key: CATALOGUE_JOB }, data: { lockedUntil: null } });
    return { requested: true };
  }

  async update(id: string, input: UpdatePlanInput) {
    const plan = await this.db.plan.findUnique({ where: { id }, select: { id: true, bundleId: true } });
    if (!plan) throw new NotFoundError("Plan");
    if (plan.bundleId === null) throw new ConflictError("This plan belongs to the previous supplier and can’t be sold any more");

    await this.db.plan.update({
      where: { id },
      data: {
        isFeatured: input.isFeatured,
        priceOverrideMinor: input.priceOverrideMinor,
        allowBelowCost: input.allowBelowCost,
        // Archived plans can't stay featured on the storefront.
        ...(input.archived === true && { archivedAt: new Date(), isFeatured: false }),
        ...(input.archived === false && { archivedAt: null }),
      },
    });
    if (input.bundleMarkupBps !== undefined) {
      await this.db.bundle.update({ where: { id: plan.bundleId }, data: { markupBps: input.bundleMarkupBps } });
    }
    await repriceAll(this.db, undefined, input.bundleMarkupBps !== undefined ? { bundleId: plan.bundleId } : { id });
    return this.get(id);
  }
}
