"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "@/components/ui/icons";
import { api } from "@/lib/api";
import styles from "@/styles/auth/auth-form.module.css";
import { Field, firstErrors } from "./fields";

export function ForgotPasswordForm({ defaultEmail }: { defaultEmail?: string }) {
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
        <h1 className={styles.title}>Check your inbox</h1>
        <p className={styles.subtitle}>
          We’ve sent a link to <strong>{sentTo}</strong> to choose a new password. It expires in 30 minutes —
          check your spam folder if it doesn’t arrive.
        </p>
        <Link href="/login/" className={`btn btn--primary ${styles.submit}`}>
          Back to log in
        </Link>
        <p className={styles.legal} style={{ marginTop: 16 }}>
          Wrong address?{" "}
          <button type="button" className={styles.forgot} onClick={() => setSentTo(null)}>
            Try another email
          </button>
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className={styles.title}>Forgot your password?</h1>
      <p className={styles.subtitle}>Enter your account’s email and we’ll send you a link to choose a new one.</p>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {error && (
          <p className={styles.alert} role="alert">
            {error}
          </p>
        )}
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="Enter your email"
          defaultValue={defaultEmail}
          required
          autoFocus
          error={fieldErrors.email}
        />
        <button type="submit" className={`btn btn--primary ${styles.submit}`} disabled={pending}>
          {pending ? "Sending…" : "Send reset link"}
          {!pending && <ArrowRight width={21} height={21} />}
        </button>
      </form>
    </>
  );
}

/** Step 2: the page the emailed link opens. */
export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    setError(null);
    setFieldErrors({});
    if (password !== form.get("confirm")) {
      setFieldErrors({ confirm: "The passwords don’t match" });
      return;
    }
    setPending(true);
    const result = await api("/auth/password-reset/confirm", { body: { token, password } });
    if (!result.ok) {
      setPending(false);
      setFieldErrors(firstErrors(result.error.fieldErrors));
      if (!result.error.fieldErrors.password) setError(result.error.message);
      return;
    }
    router.replace("/login/?reset=done");
    router.refresh();
  }

  return (
    <>
      <h1 className={styles.title}>Choose a new password</h1>
      <p className={styles.subtitle}>
        Use at least 8 characters. You’ll be signed out on all your devices and can log in with the new password.
      </p>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {error && (
          <p className={styles.alert} role="alert">
            {error}{" "}
            {error.includes("expired") && (
              <Link href="/forgot-password/" className={styles.link}>
                Request a new link
              </Link>
            )}
          </p>
        )}
        <Field
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          required
          autoFocus
          error={fieldErrors.password}
        />
        <Field
          label="Confirm new password"
          name="confirm"
          type="password"
          autoComplete="new-password"
          placeholder="Type it again"
          required
          error={fieldErrors.confirm}
        />
        <button type="submit" className={`btn btn--primary ${styles.submit}`} disabled={pending}>
          {pending ? "Saving…" : "Save new password"}
          {!pending && <ArrowRight width={21} height={21} />}
        </button>
      </form>
    </>
  );
}
