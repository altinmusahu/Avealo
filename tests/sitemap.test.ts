import { readdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LOCALE_META, LOCALES } from "@/lib/i18n/config";
import { ROUTES } from "@/lib/routes";
import { languageAlternates, SEO_PAGES } from "@/lib/seo";
import { buildSitemaps, indexXml, PAGES, urlsetXml } from "@/lib/sitemap";
import { getDatedDestinations, loadDestinations } from "@/server/modules/catalogue/catalogue";
import { importBundles, type SupplierBundle } from "@/server/modules/catalogue/import";
import { sitemapResponse } from "@/server/sitemap-response";
import { db, emptyDatabase } from "./shop";

vi.mock("next/root-params", () => ({ lang: async () => "en" }));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), connection: async () => undefined }));
vi.mock("@/lib/site", () => ({ SITE_URL: "https://avealo.com", SITE_INDEXABLE: true }));

const day = (n: number) => new Date(Date.UTC(2026, 10, n));
const destination = (slug: string, kind: "country" | "super" | "global", updatedAt = day(1)) => ({ entry: { slug, kind }, updatedAt });
const SHOP = [destination("france", "country", day(3)), destination("japan", "country", day(9)), destination("africa", "super", day(5)), destination("global", "global")];
const urlsOf = (files: ReturnType<typeof buildSitemaps>, name: string) => files.find((file) => file.name === name)?.urls.map(({ loc }) => loc);

describe("sitemap files", () => {
  it("are one per category and language, and every URL is in exactly one", () => {
    const files = buildSitemaps(SHOP);
    expect(files.map(({ name }) => name).sort()).toEqual(
      LOCALES.flatMap((locale) => ["pages", "countries", "regions", "global"].map((category) => `${category}-${LOCALE_META[locale].hreflang}`)).sort(),
    );
    expect(urlsOf(files, "countries-en")).toEqual(["https://avealo.com/esim/france/", "https://avealo.com/esim/japan/"]);
    // Named after the hreflang code; the page URLs keep their own prefix.
    expect(urlsOf(files, "regions-zh-CN")).toEqual(["https://avealo.com/zh/esim/africa/"]);
    expect(urlsOf(files, "global-ar")).toEqual(["https://avealo.com/ar/esim/global/"]);
    const all = files.flatMap(({ urls }) => urls.map(({ loc }) => loc));
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBe((PAGES.length + SHOP.length) * LOCALES.length);
  });

  it("leave out what is empty, and the directory that would be empty with it", () => {
    const files = buildSitemaps([destination("france", "country")]);
    expect(files.some(({ name }) => /^(regions|global)-/.test(name))).toBe(false);
    expect(urlsOf(files, "pages-de")).toContain("https://avealo.com/de/esim/countries/");
    expect(urlsOf(files, "pages-de")).not.toContain("https://avealo.com/de/esim/regions/");
  });

  it("continue in another file at the protocol's limits", () => {
    const shop = Array.from({ length: 5 }, (_, i) => destination(`c${i}`, "country"));
    const byCount = buildSitemaps(shop, { urls: 2, bytes: 1e6 }).filter(({ name }) => name.startsWith("countries-en"));
    expect(byCount.map(({ name, urls }) => [name, urls.length])).toEqual([["countries-en", 2], ["countries-en-2", 2], ["countries-en-3", 1]]);
    const bySize = buildSitemaps(shop, { urls: 50_000, bytes: 400 }).filter(({ name }) => name.startsWith("countries-en"));
    expect(bySize.length).toBeGreaterThan(1);
    expect(bySize.flatMap(({ urls }) => urls)).toHaveLength(5);
    for (const { urls } of bySize) expect(Buffer.byteLength(urlsetXml(urls))).toBeLessThanOrEqual(400);
  });

  it("date a page only when the date is true", () => {
    const pages = buildSitemaps(SHOP).find(({ name }) => name === "pages-en")!.urls;
    const dateOf = (path: string) => pages.find(({ loc }) => loc === `https://avealo.com${path}`)!.updatedAt;
    expect(dateOf(ROUTES.countries)).toEqual(day(9));
    expect(dateOf(ROUTES.regions)).toEqual(day(5));
    expect(dateOf(ROUTES.terms)).toBeInstanceOf(Date);
    expect(dateOf(ROUTES.faq)).toBeUndefined();
    expect(indexXml([{ name: "pages-en", urls: pages }])).toContain("<loc>https://avealo.com/sitemap-pages-en.xml</loc><lastmod>");
  });

  it("escape what XML reserves", () => {
    expect(urlsetXml([{ loc: "https://avealo.com/?a=1&b='<" }])).toContain("<loc>https://avealo.com/?a=1&amp;b=&apos;&lt;</loc>");
  });
});

describe("the sitemap's pages", () => {
  /** Public pages that are noindex or aren't a page of their own. */
  const LEFT_OUT = ["/checkout/", "/checkout/success/", "/image-credits/"];

  it("are all the fixed pages that exist", () => {
    const root = join(process.cwd(), "app/[lang]/(site)");
    const routes = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((file) => /(^|\/)page\.tsx$/.test(file))
      .map((file) => `/${file.replace(/page\.tsx$/, "")}`)
      // /esim/[slug]/ comes from the catalogue; [...missing] is the 404 page.
      .filter((route) => !route.includes("["));
    // A new page? Add it to PAGES in lib/sitemap.ts, or to LEFT_OUT if it is noindex.
    expect(PAGES.map((key) => ROUTES[key] as string).concat(LEFT_OUT).sort()).toEqual(routes.sort());
    expect(PAGES.every((key) => key in SEO_PAGES)).toBe(true);
  });

  it("name every language in their hreflang links, Chinese as Simplified", () => {
    const links = languageAlternates("/faq/");
    expect(links).toMatchObject({ en: "/faq/", de: "/de/faq/", "zh-CN": "/zh/faq/", ar: "/ar/faq/", "x-default": "/faq/" });
    expect(links).not.toHaveProperty("zh");
    // Every language and x-default: no two languages share a code.
    expect(Object.keys(links)).toHaveLength(LOCALES.length + 1);
  });
});

describe("sitemaps and the shop", () => {
  const bundle = (id: number, country: string, costMinor = 1000): SupplierBundle => ({
    id, name: `Supplier ${id}`, bundleType: "Travel", isEsim: true, isUnlimited: false, hasNumber: false, countryCodes: [country], unknownCountries: [],
    networks: null, privacyIp: null, live: { kycRequired: false, blockTier: null, isAsync: false },
    options: [{ dataMb: 5120, supplierMb: 5120, validityDays: 30, voiceMinutes: null, smsCount: null, costMinor }],
  });
  const countries = async () => urlsOf(buildSitemaps(await loadDestinations(db)), "countries-ja") ?? [];
  const changed = async (slug: string) => (await loadDestinations(db)).find(({ entry }) => entry.slug === slug)!.updatedAt.getTime();

  beforeEach(emptyDatabase);
  afterAll(() => db.$disconnect());

  it("add a destination when it goes on sale and drop it when it's withdrawn", async () => {
    await importBundles(db, [bundle(7, "FR")], { complete: true });
    expect(await countries()).toEqual(["https://avealo.com/ja/esim/france/"]);
    await importBundles(db, [bundle(8, "JP")], { complete: true });
    expect(await countries()).toEqual(["https://avealo.com/ja/esim/japan/"]);
  });

  it("change a date with the price, not with every sync", async () => {
    await importBundles(db, [bundle(7, "FR"), bundle(8, "JP")], { complete: true });
    const before = [await changed("france"), await changed("japan")];
    await importBundles(db, [bundle(7, "FR"), bundle(8, "JP", 1100)], { complete: true });
    expect(await changed("france")).toBe(before[0]);
    expect(await changed("japan")).toBeGreaterThan(before[1]);
  });

  it("answer 503 rather than an empty sitemap when nothing can be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(getDatedDestinations()).rejects.toThrow("No destinations");
    const response = await sitemapResponse(indexXml);
    expect([response.status, response.headers.get("retry-after")]).toEqual([503, "600"]);
  });
});
