import type { Metadata } from "next";
import { ToastProvider } from "@/components/ui/Toast";

/**
 * Root of the admin panel, served only on the admin host (see proxy.ts) and
 * reached there without the "/admin" prefix. Access control is per page:
 * every panel page calls `requireAdminPage()`.
 */
export const metadata: Metadata = {
  title: { default: "Avealo Admin", template: "%s · Avealo Admin" },
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return <ToastProvider>{children}</ToastProvider>;
}
