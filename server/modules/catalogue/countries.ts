import "server-only";
import { CATALOGUE, type RegionId } from "@/lib/catalogue";

/** Keepgo names countries in English, mostly like Intl does. These are the ones it spells differently. */
const ALIASES: Record<string, string> = {
  "antigua and barbuda": "AG",
  bonaire: "BQ",
  "bonaire, sint eustatius and saba": "BQ",
  "bosnia and herzegovina": "BA",
  "brunei darussalam": "BN",
  "congo-brazzaville": "CG",
  "congo-kinshasa": "CD",
  "cote d'ivoire": "CI",
  "ivory coast": "CI",
  "czech republic": "CZ",
  "hong kong": "HK",
  "iran, islamic republic of": "IR",
  "korea, republic of": "KR",
  "lao people's democratic republic": "LA",
  macao: "MO",
  macau: "MO",
  "macedonia": "MK",
  myanmar: "MM",
  "netherlands antilles": "AN",
  palestine: "PS",
  "russian federation": "RU",
  "saint kitts and nevis": "KN",
  "saint lucia": "LC",
  "saint martin": "MF",
  "saint vincent and the grenadines": "VC",
  swaziland: "SZ",
  "trinidad and tobago": "TT",
  "turks and caicos islands": "TC",
  turkey: "TR",
  "viet nam": "VN",
};

/** Names we show instead of Intl's ("Hong Kong SAR China"). */
const DISPLAY: Record<string, string> = {
  AN: "Netherlands Antilles",
  BQ: "Bonaire",
  CD: "DR Congo",
  CG: "Republic of the Congo",
  HK: "Hong Kong",
  MM: "Myanmar",
  MO: "Macao",
  PS: "Palestine",
};

const REGION_CODES: Partial<Record<RegionId, string>> = {
  balkans: "AL BA HR XK ME MK RS",
  europe:
    "AD AM AT AX AZ BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GE GG GI GR HU IE IM IS IT JE LI LT LU LV MC MD MT NL NO PL PT RO RU SE SI SJ SK SM UA VA",
  "asia-pacific":
    "AF BD BN BT CN HK ID IN JP KG KH KR KZ LA LK MM MN MO MV MY NP PH PK SG TH TJ TL TM TW UZ VN",
  "middle-east": "AE BH IL IQ IR JO KW LB OM PS QA SA SY TR YE",
  africa:
    "AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW",
  oceania: "AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PW SB TK TO TV VU WF WS",
};

const REGION_BY_CODE = new Map(
  Object.entries(REGION_CODES).flatMap(([region, codes]) => codes.split(" ").map((code) => [code, region as RegionId])),
);

const intlNames = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });

const normalize = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[’`]/g, "'")
    .toLowerCase()
    .trim();

const CODE_BY_NAME = (() => {
  const map = new Map<string, string>();
  for (let a = 65; a <= 90; a++) {
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      const name = intlNames.of(code);
      // Intl also knows retired codes ("DD" is Germany too); the first, alphabetical one isn't always current.
      if (name && Intl.getCanonicalLocales(`und-${code}`)[0] === `und-${code}`) map.set(normalize(name), code);
    }
  }
  for (const [name, code] of Object.entries(ALIASES)) map.set(name, code);
  return map;
})();

/** "Lao People's Democratic Republic" → "LA"; null for a name we don't know. */
export function countryCode(name: string): string | null {
  return CODE_BY_NAME.get(normalize(name)) ?? null;
}

const sampleFor = (code: string) => CATALOGUE.find((entry) => entry.kind === "country" && entry.code === code);

export const countryName = (code: string) => sampleFor(code)?.name ?? DISPLAY[code] ?? intlNames.of(code) ?? code;

export const slugify = (text: string) =>
  normalize(text)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const RESERVED = new Set(["countries", "regions", "global"]);

export function countrySlug(code: string) {
  const slug = sampleFor(code)?.slug ?? slugify(countryName(code));
  return RESERVED.has(slug) ? `country-${slug}` : slug;
}

/** Everything not listed is in the Americas or the Caribbean. */
export const countryRegion = (code: string): RegionId => sampleFor(code)?.region ?? REGION_BY_CODE.get(code) ?? "americas";
