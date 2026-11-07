import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { PAGE_SEO, SITE_NAME, TITLE_TEMPLATE } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import "@/styles/globals.css";

/** Body copy and UI. */
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

/** Headlines, prices and the wordmark. */
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["600", "700", "800"],
  display: "swap",
});

/** Eyebrows, order numbers, codes. */
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

/**
 * Site-wide defaults. Public pages override these through pageMetadata() /
 * buildMetadata() in lib/seo.ts, which also sets their canonical and robots.
 */
export const metadata: Metadata = {
  // Resolves relative canonical and share-preview URLs against the real domain.
  metadataBase: new URL(SITE_URL),
  title: { default: PAGE_SEO.home.title, template: TITLE_TEMPLATE },
  description: PAGE_SEO.home.description,
  applicationName: SITE_NAME,
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_GB" },
  // Pages that don't set robots themselves (auth, account) stay out of search.
  robots: { index: false, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#1e2a6e",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable} ${jetbrainsMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
