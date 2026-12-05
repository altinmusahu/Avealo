/**
 * Picks the best supported language from an Accept-Language header, e.g.
 * "de-CH,de;q=0.9,en;q=0.8" → "de". Region variants fall back to their
 * language ("fr-CA" → "fr"). No match → null, so the caller decides.
 */
import { LOCALES, type Locale } from "./config";

export function matchAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;
  const ranked = header
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const quality = q ? Number(q.slice(2)) : 1;
      return { language: tag.trim().toLowerCase().split("-")[0], quality: Number.isFinite(quality) ? quality : 0, index };
    })
    .filter((item) => item.language && item.language !== "*" && item.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);

  for (const { language } of ranked) {
    const match = LOCALES.find((locale) => locale === language);
    if (match) return match;
  }
  return null;
}
