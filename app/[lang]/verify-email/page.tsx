import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui/Logo";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { VerifyEmailForm } from "@/components/auth/VerifyEmailForm";
import styles from "@/styles/auth/verify-email.module.css";
import { safeNextPath } from "@/lib/api";
import { emailVerificationService } from "@/server/container";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";
import { ROUTES } from "@/lib/routes";
import { localizeHref } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({
  searchParams,
}: PageProps<"/[lang]/verify-email">) {
  const next = safeNextPath((await searchParams).next, ROUTES.destinations);
  const session = await getCurrentSession();
  if (!session) redirect(await localizeHref(ROUTES.login));
  if (session.user.emailVerified) redirect(await localizeHref(next));

  const { email, resendAvailableAt } = await emailVerificationService.getStatus(
    session.user,
  );

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Logo href="/" />
        {/* Signs out so "log in" can be used with another account. */}
        <SignOutButton className={styles.back}>Back to log in</SignOutButton>
      </header>

      <main>
        <div className={styles.card}>
          <Envelope />
          <h1 className={styles.title}>
            <span className="display">Check your</span>{" "}
            <span className="accent">inbox</span>
          </h1>
          <p className={styles.lede}>
            We sent a 6-digit code to <strong>{email}</strong>.
            <br />
            Enter it below to verify your email.
          </p>
          <VerifyEmailForm
            email={email}
            resendAvailableAt={resendAvailableAt?.toISOString() ?? null}
            next={next}
          />
        </div>
        <p className={styles.footnote}>The code expires in 10 minutes.</p>
      </main>
    </div>
  );
}

function Envelope() {
  return (
    <svg
      className={styles.envelope}
      viewBox="0 0 92 64"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="2"
        y="8"
        width="80"
        height="54"
        rx="9"
        fill="#eef4fe"
        stroke="#0b1324"
        strokeWidth="2.2"
      />
      <path
        d="m4 13 38 27 38-27"
        stroke="#0b1324"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="m36 14 12-8-4 16-3-5-5-3Z"
        fill="#fff"
        stroke="#0b1324"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="80" cy="10" r="9" fill="#1e2a6e" />
      <path
        d="m76 10 3 3 5-6"
        stroke="#fff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
