"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Shield } from "@/components/ui/icons";
import { api, safeNextPath } from "@/lib/api";
import type { PublicUser } from "@/server/modules/users/user.types";
import styles from "@/styles/auth/auth-form.module.css";
import { Field, SocialButtons, firstErrors } from "./fields";
import { ROUTES } from "@/lib/routes";

type Notice = { tone: "error" | "info"; text: string };

export function LoginForm({
  next,
  staff,
  initialNotice,
  googleNotice,
}: {
  next?: string;
  staff: boolean;
  initialNotice?: string;
  googleNotice?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(
    googleNotice ? { tone: "error", text: googleNotice } :
      initialNotice ? { tone: "info", text: initialNotice } : null,
  );
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setNotice(null);
    setErrors({});

    const result = await api<{ user: PublicUser }>("/auth/login", {
      body: {
        email: form.get("email"),
        password: form.get("password"),
        rememberMe: form.get("rememberMe") === "on",
      },
    });

    if (!result.ok) {
      setPending(false);
      setErrors(firstErrors(result.error.fieldErrors));
      if (result.error.code !== "VALIDATION_ERROR") {
        setNotice({ tone: "error", text: result.error.message });
      }
      return;
    }

    const { user } = result.data;
    if (staff && user.role !== "ADMIN") {
      await api("/auth/logout", { method: "POST" });
      setPending(false);
      setNotice({
        tone: "error",
        text: "This account doesn’t have staff access.",
      });
      return;
    }

    router.replace(
      user.emailVerified
        ? safeNextPath(next)
        : `/verify-email?next=${encodeURIComponent(safeNextPath(next, ROUTES.destinations))}`,
    );
    router.refresh();
  }

  const info = (text: string) => setNotice({ tone: "info", text });

  return (
    <>
      <h1 className={styles.title}>
        {staff ? "Staff sign-in" : "Welcome back"}
      </h1>
      <p className={styles.subtitle}>
        {staff
          ? "Log in with your Avealo team account."
          : "Log in to your Avealo account and manage your eSIMs, orders, and profile."}
      </p>

      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {notice && (
          <p
            className={styles.alert}
            data-tone={notice.tone}
            role={notice.tone === "error" ? "alert" : "status"}
          >
            {notice.text}
          </p>
        )}

        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="Enter your email"
          required
          error={errors.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          required
          error={errors.password}
        />

        <div className={styles.loginOptions}>
          <label className={styles.check}>
            <input type="checkbox" name="rememberMe" />
            Remember me
          </label>
          <Link href="/forgot-password/" className={styles.forgot}>
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          className={`btn btn--primary ${styles.submit}`}
          disabled={pending}
        >
          {pending ? "Logging in…" : "Log in"}
          {!pending && <ArrowRight width={21} height={21} />}
        </button>

        {!staff && (
          <>
            <p className={styles.divider}>or continue with</p>
            <SocialButtons layout="row" next={safeNextPath(next)} onUnavailable={info} />
            <p className={styles.googleTerms}>
              By creating an account with Google, you agree to our{" "}
              <Link href={ROUTES.terms}>Terms of Service</Link> and{" "}
              <Link href={ROUTES.privacy}>Privacy Policy</Link>.
            </p>
          </>
        )}

        {!staff && (
          <Link href="/login?staff=1" className={styles.staff}>
            <Shield />
            Staff sign-in
          </Link>
        )}
      </form>
    </>
  );
}
