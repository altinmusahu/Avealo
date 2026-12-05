/**
 * Brand fonts, shared by both root layouts (app/[lang]/layout.tsx for the
 * site, app/admin/layout.tsx for the admin panel). Put `fontVariables` on
 * <html>; stylesheets read the --font-* variables.
 */
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";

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

export const fontVariables = `${inter.variable} ${jakarta.variable} ${jetbrainsMono.variable}`;
