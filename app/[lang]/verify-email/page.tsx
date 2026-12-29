import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageMessages } from "@/components/i18n/PageMessages";
import { Logo } from "@/components/ui/Logo";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { VerifyEmailForm } from "@/components/auth/VerifyEmailForm";
import styles from "@/styles/auth/verify-email.module.css";
import { safeNextPath } from "@/lib/api";
import { emailVerificationService } from "@/server/container";
import { getCurrentSession } from "@/server/modules/auth/auth.guard";
import { ROUTES } from "@/lib/routes";
import { rich } from "@/lib/i18n/format";
import { getMessages, localizeHref } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).auth.verify.metaTitle };
}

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
  const { auth, ui } = await getMessages();
  const t = auth.verify;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Logo href={await localizeHref("/")} label={ui.logoHome} />
        {/* Signs out so "log in" can be used with another account. */}
        <SignOutButton className={styles.back}>{auth.forgot.back}</SignOutButton>
      </header>

      <main>
        <div className={styles.card}>
          <Envelope />
          <h1 className={styles.title}>
            <span className="display">{rich(t.title, { accent: (text) => <span className="accent">{text}</span> })}</span>
          </h1>
          <p className={styles.lede}>
            {rich(t.sent, { strong: (text) => <strong>{text}</strong> }, { email })}
            <br />
            {t.enter}
          </p>
          <PageMessages namespaces={["auth"]}>
            <VerifyEmailForm
              email={email}
              resendAvailableAt={resendAvailableAt?.toISOString() ?? null}
              next={next}
            />
          </PageMessages>
        </div>
        <p className={styles.footnote}>{t.expires}</p>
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
