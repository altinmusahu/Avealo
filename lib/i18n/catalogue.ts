/**
 * Destinations in the visitor's language. The catalogue itself is in English
 * (the mobile API and the admin panel use it as it is); pages translate it
 * here, from catalogue.* in the language files.
 */
import type { CatalogueEntry, TaglineKey } from "@/lib/catalogue";
import { LOCALE_META, type Locale } from "./config";
import { countryNameIn } from "./countries";
import { format } from "./format";
import type { Messages } from "./types";
import { units } from "./units";

type CatalogueMessages = Messages["catalogue"];

/** The name of a multi-country plan by its page, or null for one without a translation. */
export const multiCountryName = (slug: string, t: CatalogueMessages): string | null =>
  (t.names as Record<string, string | undefined>)[slug] ?? null;

/** A plan the supplier added since, named after what it covers: "Italy & Malta", "Italy, Malta + 3 countries". */
function nameFromCountries(names: string[], locale: Locale, t: CatalogueMessages) {
  const list = (items: string[], type: "conjunction" | "unit") => new Intl.ListFormat(LOCALE_META[locale].intl, { type }).format(items);
  return names.length <= 3
    ? list(names, "conjunction")
    : format(t.andMore, { names: list(names.slice(0, 2), "unit"), count: names.length - 2 });
}

export function localizeEntry(entry: CatalogueEntry, locale: Locale, t: CatalogueMessages): CatalogueEntry {
  const tagline = entry.tagline && (t.taglines[entry.tagline as TaglineKey] ?? entry.tagline);
  if (locale === "en") return { ...entry, tagline };

  const coverage = entry.coverage
    ?.map((country) => ({ ...country, name: countryNameIn(locale, country.code, country.name), englishName: country.name }))
    .sort((a, b) => a.name.localeCompare(b.name, LOCALE_META[locale].intl));
  const name =
    entry.kind === "country"
      ? countryNameIn(locale, entry.code, entry.name)
      : (multiCountryName(entry.slug, t) ?? (coverage ? nameFromCountries(coverage.map((country) => country.name), locale, t) : entry.name));
  return { ...entry, name, englishName: entry.name, tagline, coverage };
}

/** One or two sentences about a destination, for its page and search results. */
export function introFor(entry: CatalogueEntry, locale: Locale, messages: Pick<Messages, "catalogue" | "units">) {
  const t = messages.catalogue;
  const own = (t.intros as Record<string, string | undefined>)[entry.slug];
  if (own) return own;
  if (entry.kind === "country") return format(t.introCountry, { name: entry.name });
  return format(t.introMulti, {
    countries: units(locale, messages.units).countries(Number(entry.countryCount)),
    where: t.across[entry.kind === "global" ? "worldwide" : entry.region],
  });
}
