import { describe, expect, it, vi } from "vitest";
import { formatPrice } from "@/lib/currency";
import { LOCALES } from "@/lib/i18n/config";
import { countryNameIn } from "@/lib/i18n/countries";
import { plural } from "@/lib/i18n/format";
import { matchAcceptLanguage } from "@/lib/i18n/negotiate";
import { localizePath, splitLocale } from "@/lib/i18n/paths";
import { units } from "@/lib/i18n/units";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";
import ru from "@/messages/ru.json";
import { PayseraGateway } from "@/server/core/paysera";
import { destinationFor } from "@/server/modules/catalogue/destinations";

describe("languages", () => {
  it("follow the browser, whatever its region or script", () => {
    expect(matchAcceptLanguage("pt-BR,pt;q=0.9,en;q=0.8")).toBe("pt");
    expect(matchAcceptLanguage("zh-Hans-CN,zh;q=0.9")).toBe("zh");
    expect(matchAcceptLanguage("ar-EG")).toBe("ar");
    expect(matchAcceptLanguage("sq,ja;q=0.5,ru;q=0.4")).toBe("ja");
  });

  it("each have their own URLs", () => {
    expect(localizePath("/de/esim/?q=x", "ar")).toBe("/ar/esim/?q=x");
    expect(splitLocale("/zh/faq/")).toEqual({ locale: "zh", path: "/faq/" });
  });

  it("count days the way Russian and Arabic do", () => {
    const russian = [1, 3, 7, 21].map((days) => plural("ru", days, ru.home.unlimited.days));
    expect(russian).toEqual(["1 день", "3 дня", "7 дней", "21 день"]);
    const arabic = [1, 2, 7, 15].map((days) => plural("ar", days, ar.home.unlimited.days));
    expect(arabic).toEqual(["يوم واحد", "يومان", "7 أيام", "15 يومًا"]);
  });

  it("write plans, prices and countries their own way", () => {
    const plan = { dataGb: 5, validityDays: 30 };
    const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");
    expect(plain(units("fr", fr.units).plan(plan))).toBe("5 Go, 30 jours");
    expect(plain(units("ru", ru.units).plan(plan))).toBe("5 ГБ, 30 дней");
    expect(plain(formatPrice(1011, "EUR", "de-DE"))).toBe("10,11 €");
    // Marked as left-to-right, or the $ would jump in front of the US.
    expect(units("ar", ar.units).money(900, "USD")).toContain("\u2066US$\u2069");
    expect(countryNameIn("de", "CH", "Switzerland")).toBe("Schweiz");
    expect(countryNameIn("ja", "US", "United States")).toBe("アメリカ");
    expect(countryNameIn("en", "US", "United States")).toBe("United States");
  });

  it("know every multi-country destination by name", () => {
    // Any two countries will do: the bundle's id decides which page it belongs to.
    const pages = Array.from({ length: 1000 }, (_, id) => destinationFor([id], ["FR", "IT"])).filter(({ slug }) => !slug.startsWith("multi-"));
    expect(pages.length).toBeGreaterThan(20);
    // `npm run i18n:check` makes sure the other languages have what English has.
    expect(en.catalogue.names).toEqual(Object.fromEntries(pages.map(({ slug, name }) => [slug, name])));
    expect(Object.keys(en.catalogue.taglines)).toEqual(expect.arrayContaining(pages.map(({ tagline }) => tagline)));
  });

  it("only reach Paysera when its payment page is known to take them", async () => {
    const sent: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
      const body = typeof init?.body === "string" && init.body.startsWith("{") ? JSON.parse(init.body) : null;
      if (body?.experience) sent.push(body.experience.language);
      return Response.json({ access_token: "token", expires_in: 3600, link_id: "link", payment_URL: "https://pay.test" });
    });
    const paysera = new PayseraGateway("id", "secret");
    for (const language of LOCALES) {
      await paysera.createPaymentLink({ orderId: "1", name: "eSIM", amountMinor: 100, language, email: "a@avealo.test", lifetimeSeconds: 60 });
    }
    vi.unstubAllGlobals();
    expect(sent).toEqual(["en", "de", "fr", "it", "es", "en", "en", "en", "en", "en"]);
  });
});
