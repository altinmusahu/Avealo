/**
 * Idempotent seed: safe to re-run. Everything is upserted by a natural key.
 *
 *   pnpm db:seed
 *
 * The admin user is only created when SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are set.
 */
import path from "node:path";
import { config } from "dotenv";
import { hashPassword } from "better-auth/crypto";
import { createDb, type Currency, type PlanTier } from "../src/index.ts";

config({ path: path.resolve(import.meta.dirname, "../../../.env"), quiet: true });

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const db = createDb(url, { max: 2 });

const PROVIDER_SLUG = "mock";

const regions = [
  { slug: "europe", name: "Europe" },
  { slug: "balkans", name: "Balkans" },
  { slug: "asia", name: "Asia" },
  { slug: "north-america", name: "North America" },
];

const countries = [
  // The five boarding passes on the landing page
  {
    isoCode: "CH",
    slug: "switzerland",
    name: "Switzerland",
    airportCode: "ZRH",
    cityLabel: "Zürich",
    region: "europe",
  },
  {
    isoCode: "XK",
    slug: "kosovo",
    name: "Kosovo",
    airportCode: "PRN",
    cityLabel: "Pristina",
    region: "balkans",
  },
  {
    isoCode: "JP",
    slug: "japan",
    name: "Japan",
    airportCode: "HND",
    cityLabel: "Tokyo",
    region: "asia",
  },
  {
    isoCode: "US",
    slug: "united-states",
    name: "United States",
    airportCode: "JFK",
    cityLabel: "New York",
    region: "north-america",
  },
  {
    isoCode: "PT",
    slug: "portugal",
    name: "Portugal",
    airportCode: "LIS",
    cityLabel: "Lisbon",
    region: "europe",
  },
  // A few more
  {
    isoCode: "DE",
    slug: "germany",
    name: "Germany",
    airportCode: "BER",
    cityLabel: "Berlin",
    region: "europe",
  },
  {
    isoCode: "IT",
    slug: "italy",
    name: "Italy",
    airportCode: "FCO",
    cityLabel: "Rome",
    region: "europe",
  },
  {
    isoCode: "AL",
    slug: "albania",
    name: "Albania",
    airportCode: "TIA",
    cityLabel: "Tirana",
    region: "balkans",
  },
  {
    isoCode: "TH",
    slug: "thailand",
    name: "Thailand",
    airportCode: "BKK",
    cityLabel: "Bangkok",
    region: "asia",
  },
  {
    isoCode: "CA",
    slug: "canada",
    name: "Canada",
    airportCode: "YYZ",
    cityLabel: "Toronto",
    region: "north-america",
  },
];

type TierSpec = {
  tier: PlanTier;
  dataMb: number;
  validityDays: number;
  costMinor: number; // EUR, what the provider charges us
  prices: Record<Currency, number>;
  featured: boolean;
};

const tiers: TierSpec[] = [
  {
    tier: "WEEKEND",
    dataMb: 3 * 1024,
    validityDays: 7,
    costMinor: 290,
    prices: { EUR: 790, CHF: 790, USD: 890, GBP: 690 },
    featured: false,
  },
  {
    tier: "EXPLORER",
    dataMb: 10 * 1024,
    validityDays: 30,
    costMinor: 790,
    prices: { EUR: 1690, CHF: 1690, USD: 1890, GBP: 1490 },
    featured: true,
  },
  {
    tier: "NOMAD",
    dataMb: 25 * 1024,
    validityDays: 30,
    costMinor: 1590,
    prices: { EUR: 2990, CHF: 2990, USD: 3290, GBP: 2590 },
    featured: false,
  },
];

const tierName: Record<PlanTier, string> = {
  WEEKEND: "Weekend",
  EXPLORER: "Explorer",
  NOMAD: "Nomad",
};

async function main() {
  const provider = await db.provider.upsert({
    where: { slug: PROVIDER_SLUG },
    update: {},
    create: { slug: PROVIDER_SLUG, name: "Mock wholesaler" },
  });

  const regionIds = new Map<string, string>();
  for (const region of regions) {
    const row = await db.region.upsert({
      where: { slug: region.slug },
      update: { name: region.name },
      create: region,
    });
    regionIds.set(region.slug, row.id);
  }

  for (const { region, ...country } of countries) {
    const data = { ...country, regionId: regionIds.get(region) ?? null };
    const row = await db.country.upsert({
      where: { isoCode: country.isoCode },
      update: data,
      create: data,
    });

    for (const [index, spec] of tiers.entries()) {
      const gb = spec.dataMb / 1024;
      const slug = `${country.slug}-${gb}gb-${spec.validityDays}d`;
      const plan = {
        name: `${country.name} ${tierName[spec.tier]} ${gb} GB`,
        tier: spec.tier,
        coverage: "COUNTRY" as const,
        dataMb: spec.dataMb,
        validityDays: spec.validityDays,
        providerId: provider.id,
        providerPackageCode: `MOCK-${country.isoCode}-${gb}GB-${spec.validityDays}D`,
        costMinor: spec.costMinor,
        costCurrency: "EUR" as const,
        isFeatured: spec.featured,
        sortOrder: index,
      };
      const planRow = await db.plan.upsert({
        where: { slug },
        update: plan,
        create: { slug, ...plan },
      });

      await db.planCountry.upsert({
        where: { planId_countryId: { planId: planRow.id, countryId: row.id } },
        update: {},
        create: { planId: planRow.id, countryId: row.id },
      });

      for (const [currency, amountMinor] of Object.entries(spec.prices) as [Currency, number][]) {
        await db.planPrice.upsert({
          where: { planId_currency: { planId: planRow.id, currency } },
          update: { amountMinor },
          create: { planId: planRow.id, currency, amountMinor },
        });
      }
    }
  }

  await db.coupon.upsert({
    where: { code: "WELCOME10" },
    update: {},
    create: { code: "WELCOME10", percentOff: 10 },
  });

  await seedAdmin();

  const [planCount, countryCount] = await Promise.all([db.plan.count(), db.country.count()]);
  console.info(`Seeded ${countryCount} countries and ${planCount} plans.`);
}

async function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL?.toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    console.info("SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set — skipping admin user.");
    return;
  }

  const user = await db.user.upsert({
    where: { email },
    update: { role: "ADMIN" },
    create: { email, name: "Admin", role: "ADMIN", emailVerified: true },
  });

  // Same shape Better Auth writes for email/password sign-ups.
  const existing = await db.account.findFirst({
    where: { userId: user.id, providerId: "credential" },
  });
  if (!existing) {
    await db.account.create({
      data: {
        userId: user.id,
        providerId: "credential",
        accountId: user.id,
        password: await hashPassword(password),
      },
    });
  }
  console.info(`Admin user ready: ${email}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
