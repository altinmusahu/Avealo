import "server-only";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/lib/i18n/config";

/*
 * The language our emails use. Emails sent while someone uses the site follow
 * the page they're on. Emails sent later follow the language an order or chat
 * was made in, which is the only one we know for guests, and otherwise the
 * account's language.
 *
 * That language has its own table, so a server running before the migration
 * is applied keeps selling; it only writes in English until then.
 */

/** The account's language. */
export const accountLocale = (user: { locale: string } | null | undefined): Locale =>
  isLocale(user?.locale) ? user.locale : DEFAULT_LOCALE;

/** Saves the language an order or chat (`id`) was made in. Never throws: a sale matters more. */
export async function rememberLanguage(db: PrismaClient, id: string, locale: Locale | null | undefined) {
  if (!locale) return;
  try {
    await db.customerLanguage.upsert({ where: { id }, create: { id, locale }, update: { locale } });
  } catch (error) {
    console.error("Couldn’t save the customer’s language:", (error as Error).message);
  }
}

/** The language for emails about the order or chat `id`, which belongs to `user` unless a guest made it. */
export async function languageFor(db: PrismaClient, id: string, user: { locale: string } | null | undefined): Promise<Locale> {
  const saved = await db.customerLanguage.findUnique({ where: { id }, select: { locale: true } }).catch(() => null);
  return isLocale(saved?.locale) ? saved.locale : accountLocale(user);
}
