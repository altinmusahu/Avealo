import type { Country, Currency, Region } from "@route66/db";
import type {
  AdminPlanDto,
  DestinationDetail,
  Destinations,
  FromPrices,
  PlanDetailDto,
  PlanDto,
  Price,
  z,
} from "@route66/shared";
import type {
  createCountryBodySchema,
  createPlanBodySchema,
  createRegionBodySchema,
  updateCountryBodySchema,
  updatePlanBodySchema,
  updateRegionBodySchema,
} from "@route66/shared";
import { AppError } from "../errors.ts";
import type { PlanWithPrices, Repositories } from "../repositories/index.ts";

type CreateRegion = z.output<typeof createRegionBodySchema>;
type UpdateRegion = z.output<typeof updateRegionBodySchema>;
type CreateCountry = z.output<typeof createCountryBodySchema>;
type UpdateCountry = z.output<typeof updateCountryBodySchema>;
type CreatePlan = z.output<typeof createPlanBodySchema>;
type UpdatePlan = z.output<typeof updatePlanBodySchema>;

/** Lowest amount per currency across a set of prices. */
export function fromPrices(prices: { currency: Currency; amountMinor: number }[]): FromPrices {
  const result: FromPrices = {};
  for (const { currency, amountMinor } of prices) {
    const current = result[currency];
    if (current === undefined || amountMinor < current) result[currency] = amountMinor;
  }
  return result;
}

const toPrices = (prices: { currency: Currency; amountMinor: number }[]): Price[] =>
  prices.map(({ currency, amountMinor }) => ({ currency, amountMinor }));

type PlanRow = Omit<PlanWithPrices, "countries"> & Partial<Pick<PlanWithPrices, "countries">>;

function toPlan(plan: PlanRow): PlanDto {
  return {
    id: plan.id,
    slug: plan.slug,
    name: plan.name,
    tier: plan.tier,
    coverage: plan.coverage,
    dataMb: plan.dataMb,
    validityDays: plan.validityDays,
    isFeatured: plan.isFeatured,
    isTopUpAvailable: plan.isTopUpAvailable,
    prices: toPrices(plan.prices),
  };
}

function toPlanDetail(plan: PlanWithPrices): PlanDetailDto {
  return {
    ...toPlan(plan),
    countries: plan.countries.map(({ country }) => ({
      isoCode: country.isoCode,
      slug: country.slug,
      name: country.name,
    })),
  };
}

function toAdminPlan(plan: PlanWithPrices): AdminPlanDto {
  return {
    ...toPlan(plan),
    providerId: plan.providerId,
    providerPackageCode: plan.providerPackageCode,
    costMinor: plan.costMinor,
    costCurrency: plan.costCurrency,
    isActive: plan.isActive,
    sortOrder: plan.sortOrder,
    countries: plan.countries.map(({ country }) => country),
  };
}

const toAdminRegion = (region: Region) => ({
  id: region.id,
  slug: region.slug,
  name: region.name,
  createdAt: region.createdAt.toISOString(),
});

const toAdminCountry = (country: Country) => ({
  id: country.id,
  isoCode: country.isoCode,
  slug: country.slug,
  name: country.name,
  airportCode: country.airportCode,
  cityLabel: country.cityLabel,
  regionId: country.regionId,
  isActive: country.isActive,
});

export function createCatalogueService({
  repos,
  activeProviderSlug,
}: {
  repos: Repositories;
  activeProviderSlug: string;
}) {
  const { catalogue } = repos;

  async function requireRegion(regionId: string | null | undefined) {
    if (!regionId) return;
    if (!(await catalogue.findRegionById(regionId))) throw AppError.validation("Unknown regionId");
  }

  async function requirePlan(id: string) {
    const plan = await catalogue.findPlanById(id);
    if (!plan) throw AppError.notFound("Plan");
    return plan;
  }

  return {
    // ── Public ────────────────────────────────────────────────────────────

    async listDestinations(): Promise<Destinations> {
      const [countries, regions] = await Promise.all([
        catalogue.listActiveCountries(),
        catalogue.listRegions(),
      ]);

      const regionalPrices = new Map<string, { currency: Currency; amountMinor: number }[]>();
      for (const country of countries) {
        if (!country.regionId) continue;
        const prices = country.plans
          .filter(({ plan }) => plan.coverage === "REGIONAL")
          .flatMap(({ plan }) => plan.prices);
        regionalPrices.set(country.regionId, [
          ...(regionalPrices.get(country.regionId) ?? []),
          ...prices,
        ]);
      }

      return {
        countries: countries.map((country) => ({
          isoCode: country.isoCode,
          slug: country.slug,
          name: country.name,
          airportCode: country.airportCode,
          cityLabel: country.cityLabel,
          region: country.region ? { slug: country.region.slug, name: country.region.name } : null,
          fromPrices: fromPrices(country.plans.flatMap(({ plan }) => plan.prices)),
        })),
        regions: regions
          .filter((region) => region.countries.length > 0)
          .map((region) => ({
            slug: region.slug,
            name: region.name,
            countryCount: region.countries.length,
            fromPrices: fromPrices(regionalPrices.get(region.id) ?? []),
          })),
      };
    },

    async getDestination(slug: string): Promise<DestinationDetail> {
      const country = await catalogue.findActiveCountryBySlug(slug);
      if (!country) throw AppError.notFound("Destination");
      return {
        isoCode: country.isoCode,
        slug: country.slug,
        name: country.name,
        airportCode: country.airportCode,
        cityLabel: country.cityLabel,
        region: country.region ? { slug: country.region.slug, name: country.region.name } : null,
        // Only plans a customer can actually buy (priced in at least one currency).
        plans: country.plans
          .map(({ plan }) => toPlan(plan))
          .filter((plan) => plan.prices.length > 0),
      };
    },

    async getPlan(id: string): Promise<PlanDetailDto> {
      const plan = await catalogue.findPlanById(id);
      if (!plan?.isActive) throw AppError.notFound("Plan");
      return toPlanDetail(plan);
    },

    // ── Admin: regions ────────────────────────────────────────────────────

    async listRegions() {
      return (await catalogue.listRegions()).map(toAdminRegion);
    },
    async createRegion(body: CreateRegion) {
      return toAdminRegion(await catalogue.createRegion(body));
    },
    async updateRegion(id: string, body: UpdateRegion) {
      if (!(await catalogue.findRegionById(id))) throw AppError.notFound("Region");
      return toAdminRegion(await catalogue.updateRegion(id, body));
    },
    async deleteRegion(id: string) {
      if (!(await catalogue.findRegionById(id))) throw AppError.notFound("Region");
      if ((await catalogue.countCountriesInRegion(id)) > 0) {
        throw AppError.conflict("Region still has countries; move them to another region first");
      }
      await catalogue.deleteRegion(id);
    },

    // ── Admin: countries (soft delete: orders and plans reference them) ────

    async listCountries() {
      return (await catalogue.listCountries()).map(toAdminCountry);
    },
    async createCountry(body: CreateCountry) {
      await requireRegion(body.regionId);
      return toAdminCountry(await catalogue.createCountry(body));
    },
    async updateCountry(id: string, body: UpdateCountry) {
      if (!(await catalogue.findCountryById(id))) throw AppError.notFound("Country");
      await requireRegion(body.regionId);
      return toAdminCountry(await catalogue.updateCountry(id, body));
    },
    async deactivateCountry(id: string) {
      if (!(await catalogue.findCountryById(id))) throw AppError.notFound("Country");
      return toAdminCountry(await catalogue.updateCountry(id, { isActive: false }));
    },

    // ── Admin: plans (soft delete: order items reference them) ────────────

    async listPlans(filter: { countryId?: string; active?: boolean }) {
      const plans = await catalogue.listPlans({
        ...(filter.countryId && { countries: { some: { countryId: filter.countryId } } }),
        ...(filter.active !== undefined && { isActive: filter.active }),
      });
      return plans.map(toAdminPlan);
    },
    async getAdminPlan(id: string) {
      return toAdminPlan(await requirePlan(id));
    },
    async createPlan(body: CreatePlan) {
      const { countryIds, prices, providerId, ...data } = body;
      const provider = providerId
        ? { id: providerId }
        : await catalogue.findProviderBySlug(activeProviderSlug);
      if (!provider) throw AppError.validation(`Provider "${activeProviderSlug}" is not set up`);

      const plan = await catalogue.createPlan({ ...data, providerId: provider.id }, countryIds);
      for (const price of prices ?? []) {
        await catalogue.upsertPlanPrice(plan.id, price.currency, price.amountMinor);
      }
      return toAdminPlan(await requirePlan(plan.id));
    },
    async updatePlan(id: string, body: UpdatePlan) {
      await requirePlan(id);
      const { countryIds, ...data } = body;
      return toAdminPlan(await catalogue.updatePlan(id, data, countryIds));
    },
    async deactivatePlan(id: string) {
      await requirePlan(id);
      return toAdminPlan(await catalogue.updatePlan(id, { isActive: false }, undefined));
    },
    async setPlanPrice(id: string, currency: Currency, amountMinor: number) {
      await requirePlan(id);
      await catalogue.upsertPlanPrice(id, currency, amountMinor);
      return toAdminPlan(await requirePlan(id));
    },
    async deletePlanPrice(id: string, currency: Currency) {
      await requirePlan(id);
      if ((await catalogue.deletePlanPrice(id, currency)) === 0) throw AppError.notFound("Price");
      return toAdminPlan(await requirePlan(id));
    },
  };
}

export type CatalogueService = ReturnType<typeof createCatalogueService>;
