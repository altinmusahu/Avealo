import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminResetPasswordForm } from "@/components/admin/AdminPasswordForms";
import { Logo } from "@/components/ui/Logo";
import { isAdminHost } from "@/lib/admin-host";
import { passwordResetService } from "@/server/container";
import { requestHost } from "@/server/modules/auth/auth.guard";
import styles from "@/styles/admin/login.module.css";
import ui from "@/styles/admin/ui.module.css";

export const metadata: Metadata = {
  title: "Choose a new password",
  // The URL carries the reset token: never leak it to other sites.
  referrer: "no-referrer",
};

export default async function AdminResetPasswordPage({ searchParams }: PageProps<"/admin/reset-password">) {
  if (!isAdminHost(await requestHost())) notFound();
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  const valid = value !== "" && (await passwordResetService.isValid(value));

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <Logo href="/login/" />
          <span className={styles.tag}>ADMIN</span>
        </div>
        {valid ? (
          <>
            <h1 className={styles.title}>Choose a new password</h1>
            <p className={styles.subtitle}>You’ll be signed out everywhere and can sign in with the new password.</p>
            <AdminResetPasswordForm token={value} />
          </>
        ) : (
          <>
            <h1 className={styles.title}>This link has expired</h1>
            <p className={styles.subtitle}>Reset links work once and expire after 30 minutes.</p>
            <Link href="/forgot-password/" className={`${ui.btn} ${ui.primary} ${ui.block} ${styles.submit}`}>
              Request a new link
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
