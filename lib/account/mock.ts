import "server-only";
import type {
  AccountOverview,
  AccountSettingsData,
  EsimDetail,
  EsimSummary,
  TopUpOption,
} from "./types";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const GB = 1024;

/*
 * Mock data for the account area, shaped like the real thing will be.
 * Replace each function's body with service calls (eSIMs, orders, sessions…)
 * once those modules exist; pages and components won't need to change.
 * Dates are relative to now so countdowns always look right.
 */

const TOP_UP_OPTIONS: TopUpOption[] = [
  { id: "topup_1gb", dataMb: 1 * GB, extraDays: 7, priceMinor: 450, currency: "EUR" },
  { id: "topup_3gb", dataMb: 3 * GB, extraDays: 15, priceMinor: 900, currency: "EUR" },
  { id: "topup_5gb", dataMb: 5 * GB, extraDays: 30, priceMinor: 1400, currency: "EUR" },
];

function mockEsims(now: number): EsimDetail[] {
  return [
    {
      id: "esim_zrh",
      countryName: "Switzerland",
      code: "ZRH",
      tone: "red",
      planName: "Explorer",
      dataTotalMb: 5 * GB,
      dataUsedMb: 1843,
      validityDays: 30,
      status: "ACTIVE",
      expiresAt: new Date(now + 4 * DAY - 2 * HOUR),
      iccid: "89410000001234567890",
      lpaString: "LPA:1$smdp.example.com$K2-7F3A-91QX",
      providerName: "[PROVIDER]",
      orderNumber: "R66-10102",
      purchasedAt: new Date(now - 26 * DAY),
      installedOn: "iPhone · this account",
      usageUpdatedAt: new Date(now - 12 * MINUTE),
      history: [
        {
          id: "hist_10291",
          kind: "TOP_UP",
          dataMb: 3 * GB,
          createdAt: new Date(now - 10 * DAY),
          orderNumber: "R66-10291",
          amountMinor: 900,
          currency: "EUR",
        },
        {
          id: "hist_10102",
          kind: "PURCHASE",
          dataMb: 2 * GB,
          createdAt: new Date(now - 26 * DAY),
          orderNumber: "R66-10102",
          amountMinor: 1400,
          currency: "EUR",
        },
      ],
      topUpOptions: TOP_UP_OPTIONS,
    },
    {
      id: "esim_hnd",
      countryName: "Japan",
      code: "HND",
      tone: "ink",
      planName: "Nomad",
      dataTotalMb: 10 * GB,
      dataUsedMb: 0,
      validityDays: 30,
      status: "READY",
      expiresAt: null,
      iccid: "89810000009876543210",
      lpaString: "LPA:1$smdp.example.com$J9-4C2D-77PL",
      providerName: "[PROVIDER]",
      orderNumber: "R66-10377",
      purchasedAt: new Date(now - 6 * DAY),
      installedOn: null,
      usageUpdatedAt: null,
      history: [
        {
          id: "hist_10377",
          kind: "PURCHASE",
          dataMb: 10 * GB,
          createdAt: new Date(now - 6 * DAY),
          orderNumber: "R66-10377",
          amountMinor: 2200,
          currency: "EUR",
        },
      ],
      topUpOptions: TOP_UP_OPTIONS,
    },
    {
      id: "esim_lis",
      countryName: "Portugal",
      code: "LIS",
      tone: "sun",
      planName: "Weekend",
      dataTotalMb: 1 * GB,
      dataUsedMb: 0,
      validityDays: 7,
      status: "PROVISIONING",
      expiresAt: null,
      iccid: null,
      lpaString: null,
      providerName: "[PROVIDER]",
      orderNumber: "R66-10482",
      purchasedAt: new Date(now - 1 * DAY),
      installedOn: null,
      usageUpdatedAt: null,
      history: [
        {
          id: "hist_10482",
          kind: "PURCHASE",
          dataMb: 1 * GB,
          createdAt: new Date(now - 1 * DAY),
          orderNumber: "R66-10482",
          amountMinor: 450,
          currency: "EUR",
        },
      ],
      topUpOptions: [],
    },
    {
      id: "esim_prn",
      countryName: "Kosovo",
      code: "PRN",
      tone: "sea",
      planName: "Weekend",
      dataTotalMb: 1 * GB,
      dataUsedMb: 1 * GB,
      validityDays: 7,
      status: "DEPLETED",
      expiresAt: new Date(now - 40 * DAY),
      iccid: "89383000005551234567",
      lpaString: "LPA:1$smdp.example.com$P4-1B8E-03KA",
      providerName: "[PROVIDER]",
      orderNumber: "R66-09611",
      purchasedAt: new Date(now - 49 * DAY),
      installedOn: "iPhone · this account",
      usageUpdatedAt: new Date(now - 41 * DAY),
      history: [
        {
          id: "hist_09611",
          kind: "PURCHASE",
          dataMb: 1 * GB,
          createdAt: new Date(now - 49 * DAY),
          orderNumber: "R66-09611",
          amountMinor: 450,
          currency: "EUR",
        },
      ],
      topUpOptions: [],
    },
  ];
}

function toSummary({
  id,
  countryName,
  code,
  tone,
  planName,
  dataTotalMb,
  dataUsedMb,
  validityDays,
  status,
  expiresAt,
}: EsimDetail): EsimSummary {
  return { id, countryName, code, tone, planName, dataTotalMb, dataUsedMb, validityDays, status, expiresAt };
}

export async function getEsims(_userId: string): Promise<EsimSummary[]> {
  return mockEsims(Date.now()).map(toSummary);
}

export async function getEsim(_userId: string, esimId: string): Promise<EsimDetail | null> {
  return mockEsims(Date.now()).find((esim) => esim.id === esimId) ?? null;
}

export async function getAccountOverview(userId: string): Promise<AccountOverview> {
  const now = Date.now();
  const esims = await getEsims(userId);

  return {
    esims,
    recentOrders: [
      {
        id: "ord_10482",
        orderNumber: "R66-10482",
        createdAt: new Date(now - 1 * DAY),
        item: "Portugal · Weekend 1 GB",
        status: "PAID",
        totalMinor: 450,
        currency: "EUR",
      },
      {
        id: "ord_10377",
        orderNumber: "R66-10377",
        createdAt: new Date(now - 6 * DAY),
        item: "Japan · Nomad 10 GB",
        status: "FULFILLED",
        totalMinor: 2200,
        currency: "EUR",
      },
      {
        id: "ord_10291",
        orderNumber: "R66-10291",
        createdAt: new Date(now - 10 * DAY),
        item: "Top-up · Switzerland 3 GB",
        status: "FULFILLED",
        totalMinor: 900,
        currency: "EUR",
      },
      {
        id: "ord_10102",
        orderNumber: "R66-10102",
        createdAt: new Date(now - 26 * DAY),
        item: "Switzerland · Explorer 5 GB",
        status: "FULFILLED",
        totalMinor: 1400,
        currency: "EUR",
      },
      {
        id: "ord_09870",
        orderNumber: "R66-09870",
        createdAt: new Date(now - 52 * DAY),
        item: "United States · Explorer 5 GB",
        status: "REFUNDED",
        totalMinor: 1600,
        currency: "EUR",
      },
    ],
    popularDestinations: [
      { slug: "kosovo", code: "PRN", name: "Kosovo", tone: "sea" },
      { slug: "united-states", code: "JFK", name: "United States", tone: "ink" },
      { slug: "europe", code: "EU", name: "Europe", tone: "peach" },
      { slug: "turkiye", code: "IST", name: "Türkiye", tone: "red" },
      { slug: "global", code: "GL", name: "Global", tone: "sand" },
    ],
  };
}

/** Sign-in methods, sessions and push devices (profile fields come from the real user). */
export async function getAccountSettings(_userId: string): Promise<AccountSettingsData> {
  const now = Date.now();

  return {
    signInMethods: [
      { provider: "google", connected: true, detail: "lea@example.com", updatedAt: new Date(now - 26 * DAY) },
      { provider: "apple", connected: false, detail: null, updatedAt: null },
      { provider: "credential", connected: true, detail: null, updatedAt: new Date(now - 62 * DAY) },
    ],
    sessions: [
      {
        id: "sess_current",
        label: "Chrome on macOS",
        kind: "desktop",
        ipAddress: "185.67.xx.xx",
        lastActiveAt: new Date(now),
        current: true,
      },
      {
        id: "sess_iphone",
        label: "Route66 app · iPhone",
        kind: "phone",
        ipAddress: "46.99.xx.xx",
        lastActiveAt: new Date(now - 2 * HOUR),
        current: false,
      },
      {
        id: "sess_ipad",
        label: "Safari on iPad",
        kind: "tablet",
        ipAddress: "178.83.xx.xx",
        lastActiveAt: new Date(now - 6 * DAY),
        current: false,
      },
    ],
    pushDevices: [
      { id: "dev_ios", platform: "IOS", name: "iPhone 15", addedAt: new Date(now - 26 * DAY), enabled: true },
      { id: "dev_and", platform: "ANDROID", name: "Pixel 8", addedAt: new Date(now - 62 * DAY), enabled: false },
    ],
  };
}
