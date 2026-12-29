import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import { AuthSplit } from "@/components/auth/AuthSplit";
import { ResetPasswordForm } from "@/components/auth/PasswordResetForms";
import { getMessages } from "@/lib/i18n/server";
import { passwordResetService } from "@/server/container";
import styles from "@/styles/auth/auth-form.module.css";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: (await getMessages()).auth.reset.title,
    robots: { index: false, follow: false },
    // The URL carries the reset token: never leak it to other sites.
    referrer: "no-referrer",
  };
}

export default async function ResetPasswordPage({ searchParams }: PageProps<"/[lang]/reset-password">) {
  const { token } = await searchParams;
  const t = (await getMessages()).auth.reset;
  const value = typeof token === "string" ? token : "";
  const valid = value !== "" && (await passwordResetService.isValid(value));

  return (
    <AuthSplit mode="reset">
      {valid ? (
        <ResetPasswordForm token={value} />
      ) : (
        <>
          <h1 className={styles.title}>{t.expiredTitle}</h1>
          <p className={styles.subtitle}>
            {t.expiredBody}
          </p>
          <Link href="/forgot-password/" className={`btn btn--primary ${styles.submit}`}>
            {t.requestNew}
          </Link>
        </>
      )}
    </AuthSplit>
  );
}
