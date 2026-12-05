/**
 * Small, dependency-free message formatting. Works in server and client
 * components.
 *
 *   format("{count}+ destinations", { count: 190 })        → "190+ destinations"
 *   plural("de", 1, { one: "{count} Tag", other: "{count} Tage" })   → "1 Tag"
 *   rich("Check our <link>device list</link>.", { link: (text) => <Link href="…">{text}</Link> })
 *
 * Placeholders and tag names stay in English in every language file; only
 * the words around them are translated. `npm run i18n:check` verifies that.
 */
import { createElement, Fragment, type ReactNode } from "react";
import { LOCALE_META, type Locale } from "./config";

export type MessageValues = Record<string, string | number>;

/** Replaces {name} placeholders. Unknown placeholders are left as they are, so a gap is visible rather than silent. */
export function format(template: string, values: MessageValues = {}) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/**
 * Picks the plural form for `count` with the language's own rules
 * (Intl.PluralRules) and fills in {count}. Messages provide at least `other`;
 * add `one`, `zero`, `few`, `many` where the language needs them.
 */
export type PluralMessage = { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>;

export function plural(locale: Locale, count: number, forms: PluralMessage, values: MessageValues = {}) {
  const rule = new Intl.PluralRules(LOCALE_META[locale].intl).select(count);
  return format(forms[rule] ?? forms.other, { count, ...values });
}

/**
 * Renders <tag>…</tag> spans in a message as React elements, so a link or
 * emphasis can sit inside translated text without splitting the sentence
 * into fragments. Tags don't nest; text outside tags is plain.
 */
export function rich(
  template: string,
  tags: Record<string, (children: string) => ReactNode>,
  values: MessageValues = {},
): ReactNode {
  const text = format(template, values);
  const parts: ReactNode[] = [];
  const pattern = /<(\w+)>(.*?)<\/\1>/g;
  let last = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const render = tags[match[1]];
    parts.push(render ? render(match[2]) : match[2]);
    last = pattern.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts.map((part, index) => createElement(Fragment, { key: index }, part));
}
