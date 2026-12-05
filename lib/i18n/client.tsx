"use client";

/**
 * Language access for Client Components. The [lang] layout wraps every page
 * in <I18nProvider>, so any client component below it can call:
 *
 *   const locale = useLocale();          // "fr"
 *   const t = useMessages().home;        // t.hero.title
 */
import { createContext, use, type ReactNode } from "react";
import type { Locale } from "./config";
import type { ClientMessages } from "./types";

type I18nValue = { locale: Locale; messages: ClientMessages };

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, messages, children }: I18nValue & { children: ReactNode }) {
  return <I18nContext value={{ locale, messages }}>{children}</I18nContext>;
}

function useI18n() {
  const value = use(I18nContext);
  if (!value) throw new Error("useLocale()/useMessages() must be used inside <I18nProvider> (app/[lang]/layout.tsx).");
  return value;
}

export function useLocale(): Locale {
  return useI18n().locale;
}

/** For shared components that also render outside the [lang] tree (the admin panel): null there. */
export function useOptionalLocale(): Locale | null {
  return use(I18nContext)?.locale ?? null;
}

/** Only the namespaces in CLIENT_NAMESPACES (lib/i18n/types.ts) are available here. */
export function useMessages(): ClientMessages {
  return useI18n().messages;
}
