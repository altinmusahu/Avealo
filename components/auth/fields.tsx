"use client";
import { useId, useState } from "react";
import { Eye, EyeOff, Lock, Mail, User } from "@/components/ui/icons";
import { useNamespace } from "@/lib/i18n/client";
import type { Messages } from "@/lib/i18n/types";
import styles from "@/styles/auth/auth-form.module.css";
/** What went wrong with "Continue with Google": a key of auth.googleNotice in the language files. */
export type GoogleNotice = keyof Messages["auth"]["googleNotice"];
type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> & {
  label: string;
  error?: string;
  action?: React.ReactNode;
  hint?: React.ReactNode;
};
export function Field({
  label,
  error,
  action,
  hint,
  type = "text",
  className,
  ...input
}: FieldProps) {
  const t = useNamespace("auth");
  const id = useId();
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";
  const Icon = isPassword ? Lock : type === "email" ? Mail : User;
  const describedBy =
    [error ? `${id}-error` : null, hint ? `${id}-hint` : null]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        {action}
      </div>
      <div className={styles.inputWrap}>
        <Icon className={styles.inputIcon} aria-hidden="true" />
        <input
          id={id}
          type={isPassword && revealed ? "text" : type}
          className={`${styles.input} ${isPassword ? styles.inputWithToggle : ""} ${className ?? ""}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...input}
        />
        {isPassword && (
          <button
            type="button"
            className={styles.toggle}
            onClick={() => setRevealed((value) => !value)}
            aria-label={revealed ? t.hidePassword : t.showPassword}
            aria-pressed={revealed}
          >
            {revealed ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>
      {hint && <div id={`${id}-hint`}>{hint}</div>}
      {error && (
        <p id={`${id}-error`} className={styles.fieldError}>
          {error}
        </p>
      )}
    </div>
  );
}
function GoogleMark() {
  return (
    <svg width="23" height="23" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#4285f4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5h6.6c3.9-3.6 6.1-8.9 6.1-14.9Z"
      />
      <path
        fill="#34a853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.6l-6.6-5c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.2A20.4 20.4 0 0 0 24 44Z"
      />
      <path
        fill="#fbbc05"
        d="M12.6 27.9a12.4 12.4 0 0 1 0-7.8v-5.2H5.8a20.4 20.4 0 0 0 0 18.2l6.8-5.2Z"
      />
      <path
        fill="#ea4335"
        d="M24 11.7c3 0 5.7 1 7.8 3.1l5.9-5.9A19.7 19.7 0 0 0 24 4 20.4 20.4 0 0 0 5.8 14.9l6.8 5.2c1.6-4.8 6.1-8.4 11.4-8.4Z"
      />
    </svg>
  );
}
function AppleMark() {
  return (
    <svg
      width="23"
      height="25"
      viewBox="0 0 24 28"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M17.7 14.8c0-3 2.5-4.5 2.6-4.6-1.4-2.1-3.6-2.4-4.4-2.4-1.9-.2-3.7 1.1-4.6 1.1-1 0-2.5-1.1-4.1-1-2.2 0-4.2 1.3-5.3 3.2-2.3 4 .6 10 2.8 13.2 1.1 1.5 2.3 3.1 4 3 1.6-.1 2.2-1 4.2-1s2.6 1 4.3 1c1.8 0 2.9-1.5 3.9-3 1.3-1.7 1.8-3.4 1.8-3.5-.1 0-3.2-1.2-3.2-4.8ZM14.8 5.8c.9-1.1 1.5-2.6 1.3-4.1-1.3.1-2.9.9-3.9 2-.8 1-1.6 2.5-1.4 4 1.5.1 3-.8 4-1.9Z" />
    </svg>
  );
}
export function SocialButtons({
  layout,
  next,
  signup = false,
  plan,
  onUnavailable,
}: {
  layout: "stack" | "row";
  next: string;
  signup?: boolean;
  plan?: string;
  onUnavailable: (message: string) => void;
}) {
  const t = useNamespace("auth");
  const params = new URLSearchParams({ next });
  if (signup) params.set("signup", "1");
  if (plan) params.set("plan", plan);

  return (
    <div
      className={`${styles.social} ${layout === "row" ? styles.socialRow : ""}`}
    >
      <button
        type="button"
        className={styles.socialButton}
        onClick={(event) => {
          const terms = event.currentTarget.form?.elements.namedItem("acceptTerms");
          if (signup && terms instanceof HTMLInputElement && !terms.reportValidity()) return;
          window.location.assign(`/api/auth/google/?${params}`);
        }}
      >
        <GoogleMark />
        <span>{t.google}</span>
      </button>
      <button
        type="button"
        className={styles.socialButton}
        onClick={() => onUnavailable(t.appleSoon)}
      >
        <AppleMark />
        <span>{t.apple}</span>
      </button>
    </div>
  );
}
export function firstErrors(fieldErrors: Record<string, string[] | undefined>) {
  return Object.fromEntries(
    Object.entries(fieldErrors).map(([field, messages]) => [
      field,
      messages?.[0],
    ]),
  ) as Record<string, string | undefined>;
}
