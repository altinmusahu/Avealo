import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/ui/Toast";
import { fontVariables } from "@/lib/fonts";
import { SITE_URL } from "@/lib/site";
import "@/styles/globals.css";

/**
 * Root of the admin panel, served only on the admin host (see proxy.ts) and
 * reached there without the "/admin" prefix. Access control is per page:
 * every panel page calls `requireAdminPage()`.
 *
 * A root layout of its own (the site's is app/[lang]/layout.tsx): the panel
 * is staff-only and stays in English.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Avealo Admin", template: "%s · Avealo Admin" },
  robots: { index: false, follow: false, nocache: true },
};

export const viewport: Viewport = {
  themeColor: "#1e2a6e",
};

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
