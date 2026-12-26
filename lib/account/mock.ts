import "server-only";
import type {
  EsimDetail,
  EsimSummary,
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
      phoneNumber: null,
      orderNumber: "AV-10102",
      purchasedAt: new Date(now - 26 * DAY),
      usageUpdatedAt: new Date(now - 12 * MINUTE),
      history: [
        {
          id: "hist_10291",
          kind: "TOP_UP",
          pending: false,
          dataMb: 3 * GB,
          createdAt: new Date(now - 10 * DAY),
          orderNumber: "AV-10291",
          amountMinor: 900,
          currency: "EUR",
        },
        {
          id: "hist_10102",
          kind: "PURCHASE",
          pending: false,
          dataMb: 2 * GB,
          createdAt: new Date(now - 26 * DAY),
          orderNumber: "AV-10102",
          amountMinor: 1400,
          currency: "EUR",
        },
      ],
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
      phoneNumber: null,
      orderNumber: "AV-10377",
      purchasedAt: new Date(now - 6 * DAY),
      usageUpdatedAt: null,
      history: [
        {
          id: "hist_10377",
          kind: "PURCHASE",
          pending: false,
          dataMb: 10 * GB,
          createdAt: new Date(now - 6 * DAY),
          orderNumber: "AV-10377",
          amountMinor: 2200,
          currency: "EUR",
        },
      ],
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
      phoneNumber: null,
      orderNumber: "AV-10482",
      purchasedAt: new Date(now - 1 * DAY),
      usageUpdatedAt: null,
      history: [
        {
          id: "hist_10482",
          kind: "PURCHASE",
          pending: false,
          dataMb: 1 * GB,
          createdAt: new Date(now - 1 * DAY),
          orderNumber: "AV-10482",
          amountMinor: 450,
          currency: "EUR",
        },
      ],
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
      phoneNumber: null,
      orderNumber: "AV-09611",
      purchasedAt: new Date(now - 49 * DAY),
      usageUpdatedAt: new Date(now - 41 * DAY),
      history: [
        {
          id: "hist_09611",
          kind: "PURCHASE",
          pending: false,
          dataMb: 1 * GB,
          createdAt: new Date(now - 49 * DAY),
          orderNumber: "AV-09611",
          amountMinor: 450,
          currency: "EUR",
        },
      ],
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
