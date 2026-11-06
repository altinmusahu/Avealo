import { CATALOGUE, findEntry, type CatalogueEntry } from "./catalogue";

export const CATALOGUE_CURRENCY = "CHF";
export const cataloguePrice = (price: string) =>
  `${CATALOGUE_CURRENCY} ${price}`;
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
export function regionalEntryFor(entry: CatalogueEntry) {
  const slug = {
    europe: "europe-plus",
    balkans: "balkans",
    "asia-pacific": "asia-pacific",
    americas: "americas",
    "middle-east": "global",
    worldwide: "global",
  }[entry.region];
  return findEntry(slug);
}
const EXISTING_PHOTOS = new Set(["italy", "turkey", "france"]);
const REGION_PHOTOS: Record<string, string> = {
  "europe-plus": "switzerland",
  balkans: "montenegro",
  "asia-pacific": "japan",
  americas: "usa",
  global: "flight",
};
export function destinationPhoto(entry: CatalogueEntry) {
  const slug = REGION_PHOTOS[entry.slug] ?? entry.slug;
  return slug === "flight" || EXISTING_PHOTOS.has(slug)
    ? `/images/${slug}.jpg`
    : `/images/destinations/${slug}.jpg`;
}
export function destinationSuggestions(query: string) {
  const sorted = [...CATALOGUE].sort((a, b) => a.rank - b.rank);
  if (!query.trim())
    return ["switzerland", "italy", "turkey", "france"].map((slug) =>
      findEntry(slug)!,
    );
  const matches = sorted
    .filter((entry) => matchesDestination(entry, query))
    .slice(0, 5);
  if (
    matches.length > 0 &&
    matches.length < 3 &&
    matches[0].kind === "country"
  ) {
    for (const entry of [regionalEntryFor(matches[0]), findEntry("global")]) {
      if (entry && !matches.some((match) => match.slug === entry.slug))
        matches.push(entry);
    }
  }
  return matches;
}
