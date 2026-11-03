import "server-only";
import type { AccountOverview } from "./types";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/**
 * Mock data for the account overview, shaped like the real thing will be.
 * Replace the body with service calls (eSIMs, orders, catalogue) once those
 * modules exist; the page and components won't need to change.
 * Dates are relative to now so the "days left" countdown always looks right.
 */
export async function getAccountOverview(_userId: string): Promise<AccountOverview> {
  const now = Date.now();

  return {
    esims: [
      {
        id: "esim_zrh",
        countryName: "Switzerland",
        code: "ZRH",
        tone: "red",
        planName: "Explorer",
        dataTotalMb: 5 * 1024,
        dataUsedMb: 1843,
        validityDays: 30,
        status: "ACTIVE",
        expiresAt: new Date(now + 4 * DAY - 2 * HOUR),
      },
      {
        id: "esim_hnd",
        countryName: "Japan",
        code: "HND",
        tone: "ink",
        planName: "Nomad",
        dataTotalMb: 10 * 1024,
        dataUsedMb: 0,
        validityDays: 30,
        status: "READY",
        expiresAt: null,
      },
      {
        id: "esim_lis",
        countryName: "Portugal",
        code: "LIS",
        tone: "sun",
        planName: "Weekend",
        dataTotalMb: 1024,
        dataUsedMb: 0,
        validityDays: 7,
        status: "PROVISIONING",
        expiresAt: null,
      },
    ],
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
