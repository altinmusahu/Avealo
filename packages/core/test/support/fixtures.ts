import type { Currency, Db, Prisma } from "@route66/db";

let counter = 0;
const unique = () => `${Date.now().toString(36)}${(counter++).toString(36)}`;

export async function createProvider(db: Db, slug = "mock") {
  return db.provider.upsert({ where: { slug }, update: {}, create: { slug, name: "Mock" } });
}

export async function createCountry(
  db: Db,
  overrides: Partial<Prisma.CountryUncheckedCreateInput> = {},
) {
  const id = unique();
  return db.country.create({
    data: {
      isoCode: overrides.isoCode ?? id.slice(-2).toUpperCase(),
      slug: overrides.slug ?? `country-${id}`,
      name: overrides.name ?? `Country ${id}`,
      ...overrides,
    },
  });
}

export async function createPlan(
  db: Db,
  options: {
    countryIds?: string[];
    prices?: Partial<Record<Currency, number>>;
    overrides?: Partial<Prisma.PlanUncheckedCreateInput>;
  } = {},
) {
  const provider = await createProvider(db);
  const id = unique();
  const prices = options.prices ?? { EUR: 1000, CHF: 1000, USD: 1100, GBP: 900 };
  return db.plan.create({
    data: {
      slug: `plan-${id}`,
      name: `Plan ${id}`,
      tier: "EXPLORER",
      coverage: "COUNTRY",
      dataMb: 10_240,
      validityDays: 30,
      providerId: provider.id,
      providerPackageCode: `PKG-${id}`,
      costMinor: 500,
      costCurrency: "EUR",
      ...options.overrides,
      countries: { create: (options.countryIds ?? []).map((countryId) => ({ countryId })) },
      prices: {
        create: Object.entries(prices).map(([currency, amountMinor]) => ({
          currency: currency as Currency,
          amountMinor,
        })),
      },
    },
    include: { prices: true },
  });
}

export async function createUser(db: Db, overrides: Partial<Prisma.UserCreateInput> = {}) {
  return db.user.create({
    data: { email: `user-${unique()}@example.com`, emailVerified: true, ...overrides },
  });
}

export async function createOrder(
  db: Db,
  options: {
    planId: string;
    email?: string;
    userId?: string | null;
    status?: Prisma.OrderCreateInput["status"];
    itemCount?: number;
    unitPriceMinor?: number;
    createdAt?: Date;
  },
) {
  const unitPriceMinor = options.unitPriceMinor ?? 1000;
  const itemCount = options.itemCount ?? 1;
  return db.order.create({
    data: {
      orderNumber: `R66-${unique().toUpperCase()}`,
      email: options.email ?? `buyer-${unique()}@example.com`,
      userId: options.userId ?? null,
      status: options.status ?? "PENDING",
      currency: "EUR",
      subtotalMinor: unitPriceMinor * itemCount,
      totalMinor: unitPriceMinor * itemCount,
      ...(options.createdAt && { createdAt: options.createdAt }),
      items: {
        create: Array.from({ length: itemCount }, () => ({
          planId: options.planId,
          unitPriceMinor,
          planName: "Plan",
          dataMb: 10_240,
          validityDays: 30,
        })),
      },
    },
    include: { items: true },
  });
}
