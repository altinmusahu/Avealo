/**
 * Country names in the visitor's language. The browser and Node.js already
 * know them (Intl.DisplayNames); only the names below read better otherwise.
 */
import { LOCALE_META, type Locale } from "./config";

/** Their full form is a formal one, such as "Sonderverwaltungsregion Hongkong". */
const SHORT = new Set(["HK", "MO", "PS"]);

/** Names people actually use, where the official one is long or unusual. */
const OVERRIDES: Partial<Record<string, Partial<Record<Locale, string>>>> = {
  AN: {
    de: "Niederländische Antillen", fr: "Antilles néerlandaises", it: "Antille Olandesi", es: "Antillas Neerlandesas",
    pt: "Antilhas Neerlandesas", ru: "Нидерландские Антильские острова", ja: "オランダ領アンティル", zh: "荷属安的列斯", ar: "جزر الأنتيل الهولندية",
  },
  // The plan covers the island itself, not all of the Caribbean Netherlands.
  BQ: {
    de: "Bonaire", fr: "Bonaire", it: "Bonaire", es: "Bonaire", pt: "Bonaire", ru: "Бонайре", ja: "ボネール島", zh: "博奈尔", ar: "بونير",
  },
  CD: {
    de: "DR Kongo", fr: "RD Congo", it: "RD del Congo", es: "RD del Congo", pt: "RD Congo", ru: "ДР Конго",
    ja: "コンゴ民主共和国", ar: "جمهورية الكونغو الديمقراطية",
  },
  CG: {
    de: "Republik Kongo", fr: "République du Congo", it: "Repubblica del Congo", es: "República del Congo", pt: "República do Congo",
    ru: "Республика Конго", ja: "コンゴ共和国", ar: "جمهورية الكونغو",
  },
  CI: { es: "Costa de Marfil", pt: "Costa do Marfim" },
  KR: { ru: "Южная Корея" },
  // Without the former name in brackets.
  MM: { fr: "Myanmar", it: "Myanmar", es: "Myanmar", pt: "Mianmar", ru: "Мьянма", ja: "ミャンマー", ar: "ميانمار" },
  US: { de: "USA", ru: "США", ja: "アメリカ" },
  VN: { fr: "Vietnam" },
};

const names = new Map<string, Intl.DisplayNames>();

function displayNames(locale: Locale, style: "long" | "short") {
  const key = `${locale}:${style}`;
  let value = names.get(key);
  if (!value) {
    value = new Intl.DisplayNames([LOCALE_META[locale].intl], { type: "region", style, fallback: "none" });
    names.set(key, value);
  }
  return value;
}

/** "Germany" → "Deutschland"; `english` is what the catalogue calls it, used in English and for codes nobody knows. */
export function countryNameIn(locale: Locale, code: string, english: string) {
  if (locale === "en" || !/^[A-Z]{2}$/.test(code)) return english;
  const name = OVERRIDES[code]?.[locale] ?? displayNames(locale, SHORT.has(code) ? "short" : "long").of(code) ?? english;
  return name.replace("о-ва", "острова");
}
