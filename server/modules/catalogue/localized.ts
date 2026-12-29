import "server-only";
import { cache } from "react";
import type { CatalogueEntry } from "@/lib/catalogue";
import { localizeEntry } from "@/lib/i18n/catalogue";
import { getLocale, getMessages } from "@/lib/i18n/server";
import { getCatalogue } from "./catalogue";
import { planNames } from "./plan-names";

/** The destinations on sale, named in the page's language. For pages; the API uses getCatalogue. */
export const getPageCatalogue = cache(async () => {
  const [{ entries, unavailable }, locale, { catalogue }] = await Promise.all([getCatalogue(), getLocale(), getMessages()]);
  return { entries: entries.map((entry) => localizeEntry(entry, locale, catalogue)), unavailable };
});

/** One destination, named in the page's language. */
export async function pageEntry(entry: CatalogueEntry) {
  const [locale, { catalogue }] = await Promise.all([getLocale(), getMessages()]);
  return localizeEntry(entry, locale, catalogue);
}

/** planNames() in the page's language. */
export async function getPlanNames() {
  const [locale, { entries }] = await Promise.all([getLocale(), getCatalogue()]);
  return planNames(locale, entries);
}
