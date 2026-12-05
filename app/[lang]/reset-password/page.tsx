import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import { AuthSplit } from "@/components/auth/AuthSplit";
import { ResetPasswordForm } from "@/components/auth/PasswordResetForms";
import { passwordResetService } from "@/server/container";
import styles from "@/styles/auth/auth-form.module.css";

export const metadata: Metadata = {
  title: "Choose a new password",
  robots: { index: false, follow: false },
  // The URL carries the reset token: never leak it to other sites.
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({ searchParams }: PageProps<"/[lang]/reset-password">) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  const valid = value !== "" && (await passwordResetService.isValid(value));

  return (
    <AuthSplit mode="reset">
      {valid ? (
        <ResetPasswordForm token={value} />
      ) : (
        <>
          <h1 className={styles.title}>This link has expired</h1>
          <p className={styles.subtitle}>
            Reset links work once and expire after 30 minutes. Request a new one and use the newest email.
          </p>
          <Link href="/forgot-password/" className={`btn btn--primary ${styles.submit}`}>
            Request a new link
          </Link>
        </>
      )}
    </AuthSplit>
  );
}
