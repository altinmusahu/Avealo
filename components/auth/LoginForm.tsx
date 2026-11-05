"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Shield } from "@/components/ui/icons";
import { api, safeNextPath } from "@/lib/api";
import type { PublicUser } from "@/server/modules/users/user.types";
import styles from "@/styles/auth/auth-form.module.css";
import { Field, SocialButtons, firstErrors } from "./fields";
import { ROUTES } from "@/lib/routes";

type Notice = { tone: "error" | "info"; text: string };

export function LoginForm({ next, staff }: { next?: string; staff: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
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
      setNotice({ tone: "error", text: "This account doesn’t have staff access." });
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
        {staff ? (
          <>
            <span className="display">Staff</span> <span className="accent">sign-in</span>
          </>
        ) : (
          <>
            <span className="display">Log</span> <span className="accent">in</span>
          </>
        )}
      </h1>
      <p className={styles.subtitle}>
        {staff ? (
          <>
            Avealo team accounts only.{" "}
            <Link href="/login" className={styles.link}>
              Customer log in
            </Link>
          </>
        ) : (
          <>
            New to Avealo?{" "}
            <Link href="/sign-up" className={styles.link}>
              Create an account
            </Link>
          </>
        )}
      </p>

      <form className={styles.form} onSubmit={onSubmit} noValidate>
        {!staff && (
          <>
            <SocialButtons layout="stack" onUnavailable={info} />
            <p className={styles.divider}>or with email</p>
          </>
        )}

        {notice && (
          <p className={styles.alert} data-tone={notice.tone} role={notice.tone === "error" ? "alert" : "status"}>
            {notice.text}
          </p>
        )}

        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          error={errors.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          required
          error={errors.password}
          action={
            <button
              type="button"
              className={styles.forgot}
              onClick={() => info("Password reset is coming soon — contact support if you’re locked out.")}
            >
              Forgot password?
            </button>
          }
        />

        <label className={styles.check}>
          <input type="checkbox" name="rememberMe" defaultChecked />
          Keep me signed in on this device
        </label>

        <button type="submit" className={`btn btn--primary ${styles.submit}`} disabled={pending}>
          {pending ? "Logging in…" : "Log in"}
        </button>

        <p className={styles.legal}>
          By continuing you agree to our <Link href={ROUTES.terms}>Terms</Link> and{" "}
          <Link href={ROUTES.privacy}>Privacy Policy</Link>.
        </p>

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
