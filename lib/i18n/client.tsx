"use client";

/**
 * Language access for Client Components. The [lang] layout wraps every page
 * in <I18nProvider>, so any client component below it can call:
 *
 *   const locale = useLocale();          // "fr"
 *   const t = useMessages().home;        // t.hero.title
 */
import { createContext, use, useCallback, useMemo, type ReactNode } from "react";
import { api, type ApiRequest } from "@/lib/api";
import type { Locale } from "./config";
import { units } from "./units";
import type { ClientMessages, Messages, Namespace } from "./types";

type I18nValue = { locale: Locale; messages: ClientMessages & Partial<Messages> };

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ locale, messages, children }: I18nValue & { children: ReactNode }) {
  return <I18nContext value={{ locale, messages }}>{children}</I18nContext>;
}

/** Adds one page's text to what's already there. Rendered by <PageMessages>. */
export function MessagesProvider({ messages, children }: { messages: Partial<Messages>; children: ReactNode }) {
  const parent = useI18n();
  const value = useMemo(() => ({ locale: parent.locale, messages: { ...parent.messages, ...messages } }), [parent, messages]);
  return <I18nContext value={value}>{children}</I18nContext>;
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

/** Text only some pages carry. The page wraps its content in <PageMessages namespaces={["plans"]}>. */
export function useNamespace<N extends Namespace>(name: N): Messages[N] {
  const messages = useI18n().messages[name];
  if (!messages) throw new Error(`Wrap this page in <PageMessages namespaces={["${name}"]}> (components/i18n/PageMessages.tsx).`);
  return messages as Messages[N];
}

/** units() in the page's language: useUnits().size(5) → "5 GB". */
export function useUnits() {
  const { locale, messages } = useI18n();
  return useMemo(() => units(locale, messages.units), [locale, messages.units]);
}

/** The browser's /api client, with its own error messages in the page's language. */
export function useApi() {
  const { ui } = useMessages();
  return useCallback(
    <T,>(path: string, request?: ApiRequest) =>
      api<T>(path, { ...request, fallback: { network: ui.networkError, generic: ui.genericError } }),
    [ui],
  );
}
