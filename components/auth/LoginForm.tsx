"use client";

import { Link, useRouter } from "@/lib/i18n/navigation";
import { useState } from "react";
import { ArrowRight, Shield } from "@/components/ui/icons";
import { safeNextPath } from "@/lib/api";
import { useApi, useNamespace } from "@/lib/i18n/client";
import { rich } from "@/lib/i18n/format";
import type { PublicUser } from "@/server/modules/users/user.types";
import styles from "@/styles/auth/auth-form.module.css";
import { Field, SocialButtons, firstErrors, type GoogleNotice } from "./fields";
import { ROUTES } from "@/lib/routes";

type Notice = { tone: "error" | "info"; text: string };

export function LoginForm({
  next,
  staff,
  passwordChanged,
  googleNotice,
}: {
  next?: string;
  staff: boolean;
  passwordChanged: boolean;
  googleNotice?: GoogleNotice;
}) {
  const t = useNamespace("auth");
  const api = useApi();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(
    googleNotice ? { tone: "error", text: t.googleNotice[googleNotice] } :
      passwordChanged ? { tone: "info", text: t.login.passwordChanged } : null,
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
        text: t.login.noStaffAccess,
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
        {staff ? t.login.staff : t.login.title}
      </h1>
      <p className={styles.subtitle}>
        {staff ? t.login.staffSubtitle : t.login.subtitle}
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
          label={t.email}
          name="email"
          type="email"
          autoComplete="email"
          placeholder={t.emailPlaceholder}
          required
          error={errors.email}
        />
        <Field
          label={t.password}
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder={t.login.passwordPlaceholder}
          required
          error={errors.password}
        />

        <div className={styles.loginOptions}>
          <label className={styles.check}>
            <input type="checkbox" name="rememberMe" />
            {t.login.remember}
          </label>
          <Link href="/forgot-password/" className={styles.forgot}>
            {t.login.forgot}
          </Link>
        </div>

        <button
          type="submit"
          className={`btn btn--primary ${styles.submit}`}
          disabled={pending}
        >
          {pending ? t.login.pending : t.logIn}
          {!pending && <ArrowRight width={21} height={21} />}
        </button>

        {!staff && (
          <>
            <p className={styles.divider}>{t.orContinue}</p>
            <SocialButtons layout="row" next={safeNextPath(next)} onUnavailable={info} />
            <p className={styles.googleTerms}>
              {rich(t.login.googleTerms, {
                terms: (text) => <Link href={ROUTES.terms}>{text}</Link>,
                privacy: (text) => <Link href={ROUTES.privacy}>{text}</Link>,
              })}
            </p>
          </>
        )}

        {!staff && (
          <Link href="/login?staff=1" className={styles.staff}>
            <Shield />
            {t.login.staff}
          </Link>
        )}
      </form>
    </>
  );
}
