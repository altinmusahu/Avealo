import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { VerifyEmailForm } from "@/components/auth/VerifyEmailForm";
import styles from "@/components/auth/VerifyEmail.module.css";
import { emailVerificationService } from "@/server/container";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";

export const metadata: Metadata = { title: "Verify your email · Route66 eSIM" };

export default async function VerifyEmailPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (session.user.emailVerified) redirect("/account");

  const { email, resendAvailableAt } = await emailVerificationService.getStatus(session.user);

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
            <span className="display">Check your</span> <span className="serif">inbox</span>
          </h1>
          <p className={styles.lede}>
            We sent a 6-digit code to <strong>{email}</strong>.
            <br />
            Enter it below to verify your email.
          </p>
          <VerifyEmailForm email={email} resendAvailableAt={resendAvailableAt?.toISOString() ?? null} />
        </div>
        <p className={styles.footnote}>The code expires in 10 minutes.</p>
      </main>
    </div>
  );
}

function Envelope() {
  return (
    <svg className={styles.envelope} viewBox="0 0 92 64" fill="none" aria-hidden="true">
      <rect x="2" y="8" width="80" height="54" rx="9" fill="#faf4ee" stroke="#151312" strokeWidth="2.2" />
      <path d="m4 13 38 27 38-27" stroke="#151312" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="m36 14 12-8-4 16-3-5-5-3Z" fill="#fff" stroke="#151312" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="80" cy="10" r="9" fill="#b3241d" />
      <path d="m76 10 3 3 5-6" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
