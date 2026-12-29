import "server-only";
import type { Locale } from "@/lib/i18n/config";
import { format } from "@/lib/i18n/format";
import { loadMessages } from "@/lib/i18n/messages";
import en from "@/messages/en.json";

/**
 * Error messages in the visitor's language. Services keep throwing plain
 * English; `errors` in messages/en.json holds the same sentences, so the
 * translation is found by the English text. tests/error-messages.test.ts fails
 * when a customer can get a message that isn't listed there.
 */
type Texts = { [key: string]: string | Texts };

const flatten = (texts: Texts, path: string[] = []): { path: string[]; text: string }[] =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === "string" ? [{ path: [...path, key], text: value }] : flatten(value, [...path, key]),
  );

const known = flatten(en.errors);
const exact = new Map(known.map(({ path, text }) => [text, path]));
/** "You can request a new code in {seconds}s" → matches "…in 42s" and reads the 42. */
const patterns = known
  .filter(({ text }) => text.includes("{"))
  .map(({ path, text }) => ({
    path,
    pattern: new RegExp(`^${text.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{(\w+)\}/g, "(?<$1>.+)")}$`),
  }));

/** Where a message sits in `errors`, with the values filled into it. */
export function findErrorMessage(message: string) {
  const path = exact.get(message);
  if (path) return { path, values: {} };
  for (const { path, pattern } of patterns) {
    const match = message.match(pattern);
    if (match) return { path, values: { ...match.groups } };
  }
  return null;
}

type FieldErrors = Record<string, string[] | undefined>;

/** The message and field errors of a failed request, translated. Text we don't know stays in English. */
export async function translateError(
  { code, message, details }: { code: string; message: string; details?: unknown },
  locale: Locale,
) {
  if (locale === "en") return { code, message, details };
  const { errors } = await loadMessages(locale);
  const translate = (text: string) => {
    const found = findErrorMessage(text);
    if (!found) return text;
    return format(found.path.reduce<Texts | string>((texts, key) => (texts as Texts)[key], errors) as string, found.values);
  };

  const fieldErrors = (details as { fieldErrors?: FieldErrors } | undefined)?.fieldErrors;
  return {
    code,
    // What the payment provider answered is for us, not for customers.
    message: code === "PAYMENT_GATEWAY_ERROR" ? errors.orders.checkoutUnavailable : translate(message),
    details: fieldErrors
      ? {
          ...(details as object),
          fieldErrors: Object.fromEntries(Object.entries(fieldErrors).map(([field, list]) => [field, list?.map(translate)])),
        }
      : details,
  };
}
