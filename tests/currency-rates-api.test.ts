import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const request = (ip: string) =>
  new NextRequest("https://avealo.com/api/currency/rates/", { headers: { "x-forwarded-for": ip } });

/** The route with its own rates cache, fed by `answer` instead of the real rates service. */
async function openRoute(answer: () => Response) {
  vi.resetModules();
  const fetcher = vi.fn(async () => answer());
  vi.stubGlobal("fetch", fetcher);
  const { GET } = await import("@/app/api/currency/rates/route");
  return { fetcher, get: (ip = "203.0.113.1") => GET(request(ip), undefined) };
}

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => undefined));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const rows = [
  { base: "USD", quote: "EUR", rate: 0.93 },
  { base: "USD", quote: "CHF", rate: 0.86 },
];

describe("GET /api/currency/rates/", () => {
  it("sends the cached rates, without asking the rates service again", async () => {
    const { get, fetcher } = await openRoute(() => Response.json(rows));
    const response = await get();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { base: "USD", rates: { USD: 1, EUR: 0.93, CHF: 0.86 } } });
    await get();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("leaves out currencies without a usable rate", async () => {
    const { get } = await openRoute(() => new Response("", { status: 503 }));
    const response = await get();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { base: "USD", rates: { USD: 1 } } });
  });

  it("limits each visitor on their own", async () => {
    const { get } = await openRoute(() => Response.json(rows));
    for (let hit = 0; hit < 60; hit += 1) expect((await get()).status).toBe(200);
    const refused = await get();
    expect(refused.status).toBe(429);
    expect((await refused.json()).error.code).toBe("TOO_MANY_REQUESTS");
    expect((await get("203.0.113.2")).status).toBe(200);
  });
});
