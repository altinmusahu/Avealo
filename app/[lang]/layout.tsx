import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { CookieConsent } from "@/components/consent/CookieConsent";
import { lang } from "next/root-params";
import { fontVariables } from "@/lib/fonts";
import { I18nProvider } from "@/lib/i18n/client";
import { isLocale, LOCALE_META, LOCALES } from "@/lib/i18n/config";
import { loadMessages, pickClientMessages } from "@/lib/i18n/messages";
import { SITE_NAME, TITLE_TEMPLATE } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import "@/styles/globals.css";

/**
 * Root of the public site and account area, in every language. English is
 * served from unprefixed URLs (proxy.ts rewrites /esim/ to /en/esim/), the
 * other languages from /de/, /ar/ and so on (lib/i18n/config.ts).
 */
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ lang: locale }));
}

/**
 * Site-wide defaults. Public pages override these through pageMetadata() /
 * buildMetadata() in lib/seo.ts, which also sets their canonical, hreflang
 * alternates and robots.
 */
const PAYSERA_VERIFICATION = process.env.PAYSERA_VERIFICATION?.trim();

export async function generateMetadata(): Promise<Metadata> {
  const locale = await currentLocale();
  const { seo } = await loadMessages(locale);
  return {
    // Resolves relative canonical and share-preview URLs against the real domain.
    metadataBase: new URL(SITE_URL),
    title: { default: seo.pages.home.title, template: TITLE_TEMPLATE },
    description: seo.pages.home.description,
    applicationName: SITE_NAME,
    openGraph: { type: "website", siteName: SITE_NAME, locale: LOCALE_META[locale].og },
    // Pages that don't set robots themselves (auth, account) stay out of search.
    robots: { index: false, follow: true },
    // Proves to Paysera that we own the domain: <meta name="paysera-verify">, from PAYSERA_VERIFICATION.
    ...(PAYSERA_VERIFICATION && { other: { "paysera-verify": PAYSERA_VERIFICATION } }),
  };
}

export const viewport: Viewport = {
  themeColor: "#1e2a6e",
};

/** proxy.ts only ever routes supported languages here; the check narrows the type and guards direct hits. */
async function currentLocale() {
  const value = await lang();
  if (!isLocale(value)) notFound();
  return value;
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await currentLocale();
  const messages = await loadMessages(locale);
  return (
    <html lang={LOCALE_META[locale].intl} dir={LOCALE_META[locale].dir} className={fontVariables}>
      <body>
        <I18nProvider locale={locale} messages={pickClientMessages(messages)}>
          {children}
          <CookieConsent />
        </I18nProvider>
      </body>
    </html>
  );
}
