import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { Logo } from "@/components/ui/Logo";
import { isAdminHost } from "@/lib/admin-host";
import { safeNextPath } from "@/lib/api";
import { UserRole } from "@/lib/generated/prisma/enums";
import { getOptionalSession, requestHost } from "@/server/modules/auth/auth.guard";
import styles from "@/styles/admin/login.module.css";

export const metadata: Metadata = { title: "Sign in" };

export default async function AdminLoginPage({ searchParams }: PageProps<"/admin/login">) {
  if (!isAdminHost(await requestHost())) notFound();

  const { next, error, reset } = await searchParams;
  const nextPath = typeof next === "string" ? next : undefined;

  const session = await getOptionalSession();
  const isAdmin = session?.user.role === UserRole.ADMIN && session.user.emailVerified;
  if (isAdmin) {
    const target = safeNextPath(nextPath, "/");
    redirect(target.startsWith("/login") ? "/" : target);
  }

  const notice =
    error === "forbidden" || session ? "This account doesn’t have admin access." : undefined;

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.brand}>
          <Logo href="/login/" />
          <span className={styles.tag}>ADMIN</span>
        </div>
        <h1 className={styles.title}>Staff sign-in</h1>
        <p className={styles.subtitle}>Sign in with your Avealo admin account.</p>
        <AdminLoginForm
          next={nextPath}
          notice={notice}
          info={reset === "done" ? "Your password was changed — sign in with the new one." : undefined}
        />
        <p className={styles.foot}>Sessions end when you close the browser and expire after 12 hours.</p>
      </div>
    </main>
  );
}
