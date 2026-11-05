import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Montserrat } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import "@/styles/globals.css";

/** Headlines and card titles. */
const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

/** Body copy and UI. */
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

/** Eyebrows, order numbers, codes. */
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  // Resolves relative share-preview URLs (Open Graph) against the real domain.
  metadataBase: new URL(SITE_URL),
  title: "Avealo — Fly anywhere. Land connected.",
  description:
    "Avealo puts local mobile data on your phone before the wheels touch the runway. No plastic SIMs, no shop queues, no roaming surprises.",
  openGraph: {
    title: "Avealo",
    description: "Travel eSIMs, installed in seconds.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#f4f8ff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${montserrat.variable} ${inter.variable} ${jetbrainsMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
