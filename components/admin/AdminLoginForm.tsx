"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, safeNextPath } from "@/lib/api";
import styles from "@/styles/admin/login.module.css";
import ui from "@/styles/admin/ui.module.css";

export function AdminLoginForm({ next, notice, info }: { next?: string; notice?: string; info?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(notice ?? null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    const result = await api("/admin/auth/login", {
      body: { email: form.get("email"), password: form.get("password") },
    });
    if (!result.ok) {
      setPending(false);
      setError(
        result.error.code === "VALIDATION_ERROR" ? "Enter your email and password." : result.error.message,
      );
      return;
    }
    // Only same-host paths; never back to the login page itself.
    const target = safeNextPath(next, "/");
    router.replace(target.startsWith("/login") ? "/" : target);
    router.refresh();
  }

  return (
    <form className={ui.form} onSubmit={onSubmit} noValidate>
      {error ? (
        <p className={ui.alert} role="alert">
          {error}
        </p>
      ) : (
        info && (
          <p className={ui.note} role="status">
            {info}
          </p>
        )
      )}
      <label className={ui.field}>
        Email
        <input className={ui.input} name="email" type="email" autoComplete="username" required autoFocus />
      </label>
      <label className={ui.field}>
        Password
        <input className={ui.input} name="password" type="password" autoComplete="current-password" required />
      </label>
      <button type="submit" className={`${ui.btn} ${ui.primary} ${ui.block} ${styles.submit}`} disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <Link href="/forgot-password/" className={styles.link}>
        Forgot password?
      </Link>
    </form>
  );
}
