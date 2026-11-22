import { CATALOGUE, findEntry, type CatalogueEntry } from "./catalogue";

export const CATALOGUE_CURRENCY = "CHF";
export const cataloguePrice = (price: string, currency = CATALOGUE_CURRENCY) =>
  `${currency} ${price}`;
export const normalizeDestination = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
export function matchesDestination(entry: CatalogueEntry, query: string) {
  const alias =
    entry.slug === "usa"
      ? "USA United States America"
      : entry.slug === "turkey"
        ? "Turkey Turkiye"
        : "";
  return normalizeDestination(
    `${entry.name} ${entry.code} ${entry.slug.replaceAll("-", " ")} ${alias}`,
  ).includes(normalizeDestination(query));
}
export function regionalEntryFor(entry: CatalogueEntry, entries = CATALOGUE) {
  const slug = {
    europe: "europe-plus",
    balkans: "balkans",
    "asia-pacific": "asia-pacific",
    americas: "americas",
    africa: "africa",
    "middle-east": "middle-east",
    oceania: "global",
    worldwide: "global",
  }[entry.region];
  return findEntry(slug, entries);
}
/** Photos in /public/images (top level) and /public/images/destinations. */
const TOP_LEVEL_PHOTOS = new Set(["italy", "turkey", "france", "switzerland", "flight"]);
const DESTINATION_PHOTOS = new Set([
  "albania", "austria", "canada", "germany", "japan", "kosovo", "mexico",
  "montenegro", "north-macedonia", "portugal", "serbia", "south-korea",
  "spain", "thailand", "united-arab-emirates", "united-kingdom", "usa",
]);
const REGION_PHOTOS: Record<string, string> = {
  "europe-plus": "italy",
  balkans: "montenegro",
  "asia-pacific": "japan",
  americas: "usa",
  "middle-east": "united-arab-emirates",
  global: "flight",
};
/** The destination's photo, or the alpine hero shot when there isn't one yet. */
export function destinationPhoto(entry: CatalogueEntry) {
  const slug = REGION_PHOTOS[entry.slug] ?? entry.slug;
  if (TOP_LEVEL_PHOTOS.has(slug)) return `/images/${slug}.jpg`;
  if (DESTINATION_PHOTOS.has(slug)) return `/images/destinations/${slug}.jpg`;
  return "/images/backg.png";
}
export function destinationSuggestions(query: string, entries = CATALOGUE) {
  const sorted = [...entries].sort((a, b) => a.rank - b.rank);
  if (!query.trim())
    return ["switzerland", "italy", "turkey", "france"].flatMap((slug) => {
      const entry = findEntry(slug, entries);
      return entry ? [entry] : [];
    });
  const matches = sorted
    .filter((entry) => matchesDestination(entry, query))
    .slice(0, 5);
  if (
    matches.length > 0 &&
    matches.length < 3 &&
    matches[0].kind === "country"
  ) {
    for (const entry of [regionalEntryFor(matches[0], entries), findEntry("global", entries)]) {
      if (entry && !matches.some((match) => match.slug === entry.slug))
        matches.push(entry);
    }
  }
  return matches;
}
