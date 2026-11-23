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
/**
 * 2400px photos in /public/images/destinations, one per destination slug.
 * Credits live in destination-photo-credits.json; add an entry there with each new photo.
 */
const DESTINATION_PHOTOS = new Set([
  "africa", "albania", "argentina", "australia", "austria", "brazil", "canada",
  "colombia", "croatia", "egypt", "france", "germany", "greece", "india",
  "indonesia", "italy", "japan", "jordan", "kenya", "kosovo", "malaysia",
  "mexico", "montenegro", "morocco", "netherlands", "new-zealand",
  "north-macedonia", "peru", "portugal", "qatar", "saudi-arabia", "serbia",
  "singapore", "south-africa", "south-korea", "spain", "switzerland",
  "tanzania", "thailand", "tunisia", "turkey", "united-arab-emirates",
  "united-kingdom", "usa", "vietnam",
]);
const REGION_PHOTOS: Record<string, string> = {
  "europe-plus": "italy",
  balkans: "montenegro",
  "asia-pacific": "japan",
  americas: "usa",
  "middle-east": "united-arab-emirates",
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
