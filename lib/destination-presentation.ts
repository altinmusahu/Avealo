import { CATALOGUE, findEntry, type CatalogueEntry } from "./catalogue";

/** Everything is sold in US dollars. */
export const cataloguePrice = (price: string) => `$${price}`;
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
/** The best-known regional plan that covers this country, or the global one. */
export function regionalEntryFor(entry: CatalogueEntry, entries = CATALOGUE) {
  const regional = entries
    .filter((other) => other.kind === "super" && other.coverage?.some((country) => country.code === entry.code))
    .sort((a, b) => a.rank - b.rank)[0];
  return regional ?? findEntry("global", entries);
}
/**
 * 2400px photos in /public/images/destinations, one per destination slug.
 * Credits live in destination-photo-credits.json; add an entry there with each new photo.
 */
const DESTINATION_PHOTOS = new Set([
  "france", "germany", "greece", "italy", "spain", "switzerland", "turkey",
]);
const REGION_PHOTOS: Record<string, string> = {
  "europe-plus": "italy",
};
/** The destination's photo, or the alpine hero shot when there isn't one yet. */
export function destinationPhoto(entry: CatalogueEntry) {
  if (entry.slug === "global") return "/images/flight.jpg";
  const slug = REGION_PHOTOS[entry.slug] ?? entry.slug;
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
