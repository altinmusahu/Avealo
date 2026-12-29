import "server-only";
import { cache } from "react";
import en from "@/messages/en.json";
import type { SeoPageKey } from "@/lib/seo";
import type { Locale } from "./config";
import { CLIENT_NAMESPACES, type ClientMessages, type Messages } from "./types";

/**
 * One loader per language. Each file is checked against messages/en.json, so
 * a key missing in any translation fails `npm run typecheck`. Languages other
 * than English load on demand and only on the server.
 */
const LOADERS: Record<Locale, () => Promise<Messages>> = {
  en: async () => en,
  de: () => import("@/messages/de.json").then((module) => module.default),
  fr: () => import("@/messages/fr.json").then((module) => module.default),
  it: () => import("@/messages/it.json").then((module) => module.default),
  es: () => import("@/messages/es.json").then((module) => module.default),
  pt: () => import("@/messages/pt.json").then((module) => module.default),
  ru: () => import("@/messages/ru.json").then((module) => module.default),
  ja: () => import("@/messages/ja.json").then((module) => module.default),
  zh: () => import("@/messages/zh.json").then((module) => module.default),
  ar: () => import("@/messages/ar.json").then((module) => module.default),
};

/** Every SEO page in lib/seo.ts needs a title and description in the language files. */
en.seo.pages satisfies Record<SeoPageKey, { title: string; description: string }>;

/** The full dictionary for a language, loaded once per request. */
export const loadMessages = cache((locale: Locale) => LOADERS[locale]());

/** The subset client components can read through useMessages(). */
export function pickClientMessages(messages: Messages): ClientMessages {
  return Object.fromEntries(CLIENT_NAMESPACES.map((namespace) => [namespace, messages[namespace]])) as ClientMessages;
}
