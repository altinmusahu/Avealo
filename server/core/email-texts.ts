import "server-only";
import type { Locale } from "@/lib/i18n/config";
import { loadMessages } from "@/lib/i18n/messages";
import { localizePath } from "@/lib/i18n/paths";
import { SITE_URL } from "@/lib/site";
import { renderEmail } from "./email-layout";

/** What an email to a customer needs in their language: its texts, our links and the layout. */
export async function emailTexts(locale: Locale) {
  const messages = await loadMessages(locale);
  return {
    messages,
    t: messages.emails,
    /** "/faq/" → "https://avealo.com/de/faq/" */
    href: (path: string) => `${SITE_URL}${localizePath(path, locale)}`,
    render: (options: Omit<Parameters<typeof renderEmail>[0], "locale" | "tagline">) =>
      renderEmail({ ...options, locale, tagline: messages.emails.tagline }),
  };
}
