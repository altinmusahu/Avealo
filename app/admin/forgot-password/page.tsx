import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminForgotPasswordForm } from "@/components/admin/AdminPasswordForms";
import { Logo } from "@/components/ui/Logo";
import { isAdminHost } from "@/lib/admin-host";
import { requestHost } from "@/server/modules/auth/auth.guard";
import styles from "@/styles/admin/login.module.css";

export const metadata: Metadata = { title: "Forgot password" };

export default async function AdminForgotPasswordPage() {
  if (!isAdminHost(await requestHost())) notFound();
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <Logo href="/login/" />
          <span className={styles.tag}>ADMIN</span>
        </div>
        <h1 className={styles.title}>Forgot your password?</h1>
        <p className={styles.subtitle}>Enter your admin email and we’ll send you a link to choose a new one.</p>
        <AdminForgotPasswordForm />
      </div>
    </main>
  );
}
