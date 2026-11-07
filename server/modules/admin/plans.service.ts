import "server-only";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { Currency } from "@/lib/generated/prisma/enums";
import { NotFoundError, ValidationError } from "@/server/core/errors";
import { ADMIN_PAGE_SIZE, contains, DAY_MS, isUniqueViolation, pageArgs, paidOrderWhere } from "./admin.shared";
import type { CreatePlanInput, PlansQuery, UpdatePlanInput } from "./admin.schema";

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
      archivedAt: archived ? { not: null } : null,
      ...(search && {
        OR: [
          { slug: contains(search) },
          { providerPackageCode: contains(search) },
          { countries: { some: { country: { name: contains(search) } } } },
          { countries: { some: { country: { isoCode: search.toUpperCase() } } } },
        ],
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

  providers() {
    return this.db.provider.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  }

  async update(id: string, input: UpdatePlanInput) {
    const exists = await this.db.plan.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw new NotFoundError("Plan");

    await this.db.$transaction(async (tx) => {
      if (input.isFeatured !== undefined || input.archived !== undefined) {
        await tx.plan.update({
          where: { id },
          data: {
            isFeatured: input.isFeatured,
            // Archived plans can't stay featured on the storefront.
            ...(input.archived === true && { archivedAt: new Date(), isFeatured: false }),
            ...(input.archived === false && { archivedAt: null }),
          },
        });
      }
      for (const [currency, amount] of Object.entries(input.prices ?? {}) as [Currency, number | null][]) {
        if (amount === null) {
          await tx.planPrice.deleteMany({ where: { planId: id, currency } });
        } else {
          await tx.planPrice.upsert({
            where: { planId_currency: { planId: id, currency } },
            create: { planId: id, currency, amountMinor: amount },
            update: { amountMinor: amount },
          });
        }
      }
    });
    return this.get(id);
  }

  async create(input: CreatePlanInput) {
    const codes = [...new Set(input.countryCodes)];
    const countries = await this.db.country.findMany({
      where: { isoCode: { in: codes } },
      select: { id: true, isoCode: true },
    });
    const missing = codes.filter((code) => !countries.some((c) => c.isoCode === code));
    if (missing.length) {
      throw new ValidationError("Unknown country codes", {
        fieldErrors: { countryCodes: [`Not in the catalogue: ${missing.join(", ")}`] },
      });
    }

    return this.db.plan.create({
      data: {
        slug: input.slug,
        tier: input.tier,
        coverage: input.coverage,
        dataMb: input.dataMb,
        validityDays: input.validityDays,
        providerId: input.providerId,
        providerPackageCode: input.providerPackageCode,
        costMinor: input.costMinor,
        isFeatured: input.isFeatured,
        countries: { create: countries.map((country) => ({ countryId: country.id })) },
        prices: { create: { currency: Currency.EUR, amountMinor: input.eurPriceMinor } },
      },
      select: { id: true, slug: true },
    }).catch((err) => {
      if (!isUniqueViolation(err)) throw err;
      throw new ValidationError("Invalid request", {
        fieldErrors: { slug: ["This slug, or this provider package, is already used by another plan"] },
      });
    });
  }
}
