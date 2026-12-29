import "server-only";
import { planDestination, type PlanForLabel } from "@/lib/admin/labels";
import { localizeEntry, multiCountryName } from "@/lib/i18n/catalogue";
import type { CatalogueEntry } from "@/lib/catalogue";
import type { Locale } from "@/lib/i18n/config";
import { countryNameIn } from "@/lib/i18n/countries";
import { loadMessages } from "@/lib/i18n/messages";
import { units } from "@/lib/i18n/units";
import { slugOfMultiCountryName } from "./destinations";

/**
 * Names of plans people already bought, in a language. Orders and eSIMs carry
 * the English names, which the admin panel and the mobile API use as they are.
 *
 * Emails use this too, outside any request, so the language is passed in and so
 * are the destinations on sale. Those are only needed for a mix of countries we
 * haven't named ourselves; without them it keeps its English name.
 */
export async function planNames(locale: Locale, entries: CatalogueEntry[] = []) {
  const messages = await loadMessages(locale);
  const { megabytes } = units(locale, messages.units);

  /** "Italy" → "Italien". `countryCode` is set for single-country plans. */
  function destination(name: string, countryCode?: string | null) {
    if (locale === "en") return name;
    if (countryCode) return countryNameIn(locale, countryCode.toUpperCase(), name);
    const slug = slugOfMultiCountryName(name);
    const page = slug ? null : entries.find((entry) => entry.name === name);
    return (slug && multiCountryName(slug, messages.catalogue)) || (page ? localizeEntry(page, locale, messages.catalogue).name : name);
  }

  /** "Explorer" or "EXPLORER" → "Explorateur" */
  const tier = (value: string) => (messages.units.tiers as Record<string, string | undefined>)[value.toUpperCase()] ?? value;

  /** "Italy · Explorer 5 GB" */
  const label = (plan: PlanForLabel) => {
    const country = plan.coverage === "COUNTRY" && !plan.destinationName ? plan.countries[0]?.country.isoCode : null;
    return `${destination(planDestination(plan), country)} · ${tier(plan.tier)} ${megabytes(plan.dataMb)}`;
  };

  return { destination, tier, label };
}
