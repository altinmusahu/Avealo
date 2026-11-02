import type { Currency, Db, DbClient, Prisma } from "@route66/db";

const planWithPrices = {
  prices: { orderBy: { currency: "asc" } },
  countries: {
    include: { country: { select: { id: true, isoCode: true, slug: true, name: true } } },
  },
} satisfies Prisma.PlanInclude;

export type PlanWithPrices = Prisma.PlanGetPayload<{ include: typeof planWithPrices }>;

export function createCatalogueRepository(db: Db) {
  return {
    // ── Public reads ──────────────────────────────────────────────────────

    /** Active countries with the coverage and prices of their active plans (for "from" prices). */
    listActiveCountries(tx: DbClient = db) {
      return tx.country.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        include: {
          region: true,
          plans: {
            where: { plan: { isActive: true } },
            select: { plan: { select: { coverage: true, prices: true } } },
          },
        },
      });
    },

    listRegions(tx: DbClient = db) {
      return tx.region.findMany({
        orderBy: { name: "asc" },
        include: { countries: { where: { isActive: true }, select: { id: true } } },
      });
    },

    findActiveCountryBySlug(slug: string, tx: DbClient = db) {
      return tx.country.findFirst({
        where: { slug, isActive: true },
        include: {
          region: true,
          plans: {
            where: { plan: { isActive: true } },
            include: { plan: { include: { prices: { orderBy: { currency: "asc" } } } } },
            orderBy: { plan: { sortOrder: "asc" } },
          },
        },
      });
    },

    findPlanById(id: string, tx: DbClient = db): Promise<PlanWithPrices | null> {
      return tx.plan.findUnique({ where: { id }, include: planWithPrices });
    },

    /** Plans plus their price in one currency, for server-side checkout pricing. */
    findPlansForPricing(ids: string[], currency: Currency, tx: DbClient = db) {
      return tx.plan.findMany({
        where: { id: { in: ids } },
        include: { prices: { where: { currency } } },
      });
    },

    listActivePlansForProvider(providerId: string, tx: DbClient = db) {
      return tx.plan.findMany({ where: { providerId, isActive: true } });
    },

    // ── Providers ─────────────────────────────────────────────────────────

    findProviderBySlug(slug: string, tx: DbClient = db) {
      return tx.provider.findUnique({ where: { slug } });
    },

    // ── Admin: regions ────────────────────────────────────────────────────

    createRegion(data: Prisma.RegionCreateInput, tx: DbClient = db) {
      return tx.region.create({ data });
    },
    updateRegion(id: string, data: Prisma.RegionUpdateInput, tx: DbClient = db) {
      return tx.region.update({ where: { id }, data });
    },
    deleteRegion(id: string, tx: DbClient = db) {
      return tx.region.delete({ where: { id } });
    },
    findRegionById(id: string, tx: DbClient = db) {
      return tx.region.findUnique({ where: { id } });
    },
    /** All countries in the region, active or not (they all hold a foreign key to it). */
    countCountriesInRegion(regionId: string, tx: DbClient = db) {
      return tx.country.count({ where: { regionId } });
    },

    // ── Admin: countries ──────────────────────────────────────────────────

    listCountries(tx: DbClient = db) {
      return tx.country.findMany({ orderBy: { name: "asc" }, include: { region: true } });
    },
    findCountryById(id: string, tx: DbClient = db) {
      return tx.country.findUnique({ where: { id }, include: { region: true } });
    },
    createCountry(data: Prisma.CountryUncheckedCreateInput, tx: DbClient = db) {
      return tx.country.create({ data, include: { region: true } });
    },
    updateCountry(id: string, data: Prisma.CountryUncheckedUpdateInput, tx: DbClient = db) {
      return tx.country.update({ where: { id }, data, include: { region: true } });
    },

    // ── Admin: plans & prices ─────────────────────────────────────────────

    listPlans(where: Prisma.PlanWhereInput, tx: DbClient = db) {
      return tx.plan.findMany({ where, include: planWithPrices, orderBy: [{ slug: "asc" }] });
    },
    createPlan(
      data: Omit<Prisma.PlanUncheckedCreateInput, "countries" | "prices">,
      countryIds: string[],
      tx: DbClient = db,
    ) {
      return tx.plan.create({
        data: { ...data, countries: { create: countryIds.map((countryId) => ({ countryId })) } },
        include: planWithPrices,
      });
    },
    updatePlan(
      id: string,
      data: Omit<Prisma.PlanUncheckedUpdateInput, "countries" | "prices">,
      countryIds: string[] | undefined,
      tx: DbClient = db,
    ) {
      return tx.plan.update({
        where: { id },
        data: {
          ...data,
          ...(countryIds && {
            countries: {
              deleteMany: {},
              create: countryIds.map((countryId) => ({ countryId })),
            },
          }),
        },
        include: planWithPrices,
      });
    },
    upsertPlanPrice(planId: string, currency: Currency, amountMinor: number, tx: DbClient = db) {
      return tx.planPrice.upsert({
        where: { planId_currency: { planId, currency } },
        create: { planId, currency, amountMinor },
        update: { amountMinor },
      });
    },
    async deletePlanPrice(planId: string, currency: Currency, tx: DbClient = db) {
      const { count } = await tx.planPrice.deleteMany({ where: { planId, currency } });
      return count;
    },
  };
}

export type CatalogueRepository = ReturnType<typeof createCatalogueRepository>;
