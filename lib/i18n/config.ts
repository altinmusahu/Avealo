/**
 * Supported languages. This is the one place to add or remove a language:
 * add its code here, its entry in LOCALE_META, and messages/<code>.json.
 * TypeScript then reports every place that still needs a translation.
 *
 * Safe to import anywhere: proxy, server, client.
 */
export const LOCALES = ["en", "de", "fr", "it", "es", "pt", "ru", "ja", "zh", "ar"] as const;

export type Locale = (typeof LOCALES)[number];

/**
 * Served without a prefix (/esim/), so the URLs that existed before
 * translations keep working and keep their search ranking. Every other
 * language lives under its code: /de/esim/, /fr/esim/…
 */
export const DEFAULT_LOCALE: Locale = "en";

export type LocaleMeta = {
  /** The language's own name, as shown in the language picker. */
  nativeName: string;
  /** Country whose flag stands for the language in the picker: a code from public/images/flags. */
  flag: string;
  /** English name, for admin screens and logs. */
  englishName: string;
  /** BCP 47 tag for Intl formatting (dates, numbers, currencies) and <html lang>. */
  intl: string;
  /**
   * What search engines are told: the hreflang links and the sitemap file names
   * (sitemap-pages-zh-CN.xml). Usually the plain language, so it reaches its
   * speakers in every country. It isn't the URL prefix: that is the locale's code.
   */
  hreflang: string;
  /** Open Graph locale, e.g. "de_DE". */
  og: string;
  /** Reading direction, set on <html>. */
  dir: "ltr" | "rtl";
};

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en: { nativeName: "English", flag: "gb", englishName: "English", intl: "en-GB", hreflang: "en", og: "en_GB", dir: "ltr" },
  de: { nativeName: "Deutsch", flag: "de", englishName: "German", intl: "de-DE", hreflang: "de", og: "de_DE", dir: "ltr" },
  fr: { nativeName: "Français", flag: "fr", englishName: "French", intl: "fr-FR", hreflang: "fr", og: "fr_FR", dir: "ltr" },
  it: { nativeName: "Italiano", flag: "it", englishName: "Italian", intl: "it-IT", hreflang: "it", og: "it_IT", dir: "ltr" },
  es: { nativeName: "Español", flag: "es", englishName: "Spanish", intl: "es-ES", hreflang: "es", og: "es_ES", dir: "ltr" },
  pt: { nativeName: "Português", flag: "pt", englishName: "Portuguese", intl: "pt-PT", hreflang: "pt", og: "pt_PT", dir: "ltr" },
  ru: { nativeName: "Русский", flag: "ru", englishName: "Russian", intl: "ru-RU", hreflang: "ru", og: "ru_RU", dir: "ltr" },
  ja: { nativeName: "日本語", flag: "jp", englishName: "Japanese", intl: "ja-JP", hreflang: "ja", og: "ja_JP", dir: "ltr" },
  zh: { nativeName: "简体中文", flag: "cn", englishName: "Chinese (Simplified)", intl: "zh-CN", hreflang: "zh-CN", og: "zh_CN", dir: "ltr" },
  // The Emirates, because prices beside the text use 0-9 too; ar-EG and ar-SA would mix in ٠-٩.
  ar: { nativeName: "العربية", flag: "ae", englishName: "Arabic", intl: "ar-AE", hreflang: "ar", og: "ar_AR", dir: "rtl" },
};

/**
 * Remembers the visitor's language. Set whenever a localized URL is visited
 * or a language is picked, and read by proxy.ts to send unprefixed URLs
 * (/esim/) to the right language (/de/esim/). Not httpOnly: the language
 * picker writes it before navigating.
 */
export const LOCALE_COOKIE = "avealo_locale";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}
