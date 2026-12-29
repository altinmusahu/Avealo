"use client";

import { Link, useRouter } from "@/lib/i18n/navigation";
import { useState } from "react";
import { ArrowRight } from "@/components/ui/icons";
import { useApi, useNamespace } from "@/lib/i18n/client";
import { rich } from "@/lib/i18n/format";
import styles from "@/styles/auth/auth-form.module.css";
import { Field, firstErrors } from "./fields";

export function ForgotPasswordForm({ defaultEmail }: { defaultEmail?: string }) {
  const t = useNamespace("auth");
  const api = useApi();
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    setPending(true);
    setError(null);
    setFieldErrors({});
    const result = await api("/auth/password-reset/request", { body: { email } });
    setPending(false);
    if (!result.ok) {
      setFieldErrors(firstErrors(result.error.fieldErrors));
      if (result.error.code !== "VALIDATION_ERROR") setError(result.error.message);
      return;
    }
    setSentTo(email.trim());
  }

  if (sentTo) {
    return (
      <>
        <h1 className={styles.title}>{t.forgot.sentTitle}</h1>
        <p className={styles.subtitle}>
          {rich(t.forgot.sentBody, { strong: (text) => <strong>{text}</strong> }, { email: sentTo })}
        </p>
        <Link href="/login/" className={`btn btn--primary ${styles.submit}`}>
          {t.forgot.back}
        </Link>
        <p className={styles.legal} style={{ marginTop: 16 }}>
          {t.forgot.wrongAddress}{" "}
          <button type="button" className={styles.forgot} onClick={() => setSentTo(null)}>
            {t.forgot.tryAnother}
          </button>
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className={styles.title}>{t.forgot.title}</h1>
      <p className={styles.subtitle}>{t.forgot.subtitle}</p>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {error && (
          <p className={styles.alert} role="alert">
            {error}
          </p>
        )}
        <Field
          label={t.email}
          name="email"
          type="email"
          autoComplete="email"
          placeholder={t.emailPlaceholder}
          defaultValue={defaultEmail}
          required
          autoFocus
          error={fieldErrors.email}
        />
        <button type="submit" className={`btn btn--primary ${styles.submit}`} disabled={pending}>
          {pending ? t.forgot.sending : t.forgot.submit}
          {!pending && <ArrowRight width={21} height={21} />}
        </button>
      </form>
    </>
  );
}

/** Step 2: the page the emailed link opens. */
export function ResetPasswordForm({ token }: { token: string }) {
  const t = useNamespace("auth");
  const api = useApi();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The link stopped working while the page was open. */
  const [expired, setExpired] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    setError(null);
    setExpired(false);
    setFieldErrors({});
    if (password !== form.get("confirm")) {
      setFieldErrors({ confirm: t.reset.mismatch });
      return;
    }
    setPending(true);
    const result = await api("/auth/password-reset/confirm", { body: { token, password } });
    if (!result.ok) {
      setPending(false);
      setFieldErrors(firstErrors(result.error.fieldErrors));
      if (!result.error.fieldErrors.password) {
        setError(result.error.message);
        // Without a problem in the password itself, a refused reset means the link no longer works.
        setExpired(result.error.code === "VALIDATION_ERROR");
      }
      return;
    }
    router.replace("/login/?reset=done");
    router.refresh();
  }

  return (
    <>
      <h1 className={styles.title}>{t.reset.title}</h1>
      <p className={styles.subtitle}>
        {t.reset.subtitle}
      </p>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {error && (
          <p className={styles.alert} role="alert">
            {error}{" "}
            {expired && (
              <Link href="/forgot-password/" className={styles.link}>
                {t.reset.requestNew}
              </Link>
            )}
          </p>
        )}
        <Field
          label={t.reset.newPassword}
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder={t.reset.newPlaceholder}
          required
          autoFocus
          error={fieldErrors.password}
        />
        <Field
          label={t.reset.confirm}
          name="confirm"
          type="password"
          autoComplete="new-password"
          placeholder={t.reset.confirmPlaceholder}
          required
          error={fieldErrors.confirm}
        />
        <button type="submit" className={`btn btn--primary ${styles.submit}`} disabled={pending}>
          {pending ? t.reset.saving : t.reset.submit}
          {!pending && <ArrowRight width={21} height={21} />}
        </button>
      </form>
    </>
  );
}
