"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { ADMIN_PATHS } from "@/lib/admin/url";
import styles from "@/styles/admin/login.module.css";
import ui from "@/styles/admin/ui.module.css";

/** Staff "forgot password": only admin accounts get an email, but the answer is always the same. */
export function AdminForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    setPending(true);
    setError(null);
    const result = await api("/admin/auth/password-reset/request", { body: { email } });
    setPending(false);
    if (!result.ok) {
      setError(result.error.code === "VALIDATION_ERROR" ? "Enter a valid email address." : result.error.message);
      return;
    }
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <div className={ui.form}>
        <p className={ui.note}>
          If <strong>{sentTo}</strong> is an admin account, a reset link is on its way. It expires in 30 minutes.
        </p>
        <Link href={ADMIN_PATHS.login} className={`${ui.btn} ${ui.primary} ${ui.block} ${styles.submit}`}>
          Back to sign-in
        </Link>
      </div>
    );
  }

  return (
    <form className={ui.form} onSubmit={onSubmit} noValidate>
      {error && (
        <p className={ui.alert} role="alert">
          {error}
        </p>
      )}
      <label className={ui.field}>
        Email
        <input className={ui.input} name="email" type="email" autoComplete="username" required autoFocus />
      </label>
      <button type="submit" className={`${ui.btn} ${ui.primary} ${ui.block} ${styles.submit}`} disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </button>
      <Link href={ADMIN_PATHS.login} className={styles.link}>
        Back to sign-in
      </Link>
    </form>
  );
}

export function AdminResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    setError(null);
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== form.get("confirm")) return setError("The passwords don’t match.");

    setPending(true);
    const result = await api("/admin/auth/password-reset/confirm", { body: { token, password } });
    if (!result.ok) {
      setPending(false);
      setError(result.error.fieldErrors.password?.[0] ?? result.error.message);
      return;
    }
    router.replace(`${ADMIN_PATHS.login}?reset=done`);
    router.refresh();
  }

  return (
    <form className={ui.form} onSubmit={onSubmit} noValidate>
      {error && (
        <p className={ui.alert} role="alert">
          {error}
        </p>
      )}
      <label className={ui.field}>
        New password
        <input className={ui.input} name="password" type="password" autoComplete="new-password" required autoFocus />
        <span className={ui.hint}>At least 8 characters.</span>
      </label>
      <label className={ui.field}>
        Confirm new password
        <input className={ui.input} name="confirm" type="password" autoComplete="new-password" required />
      </label>
      <button type="submit" className={`${ui.btn} ${ui.primary} ${ui.block} ${styles.submit}`} disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
