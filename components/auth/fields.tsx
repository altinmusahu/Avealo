"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "@/components/ui/icons";
import styles from "@/styles/auth/auth-form.module.css";

type FieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "id"> & {
  label: string;
  error?: string;
  /** Rendered at the end of the label row, e.g. "Forgot password?". */
  action?: React.ReactNode;
  /** Rendered under the input, e.g. a strength meter. */
  hint?: React.ReactNode;
};

export function Field({ label, error, action, hint, type = "text", className, ...input }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";

  return (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        {action}
      </div>

      <div className={styles.inputWrap}>
        <input
          id={id}
          type={isPassword && revealed ? "text" : type}
          className={`${styles.input} ${isPassword ? styles.inputWithToggle : ""} ${className ?? ""}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          {...input}
        />
        {isPassword && (
          <button
            type="button"
            className={styles.toggle}
            onClick={() => setRevealed((r) => !r)}
            aria-label={revealed ? "Hide password" : "Show password"}
            aria-pressed={revealed}
          >
            {revealed ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>

      {hint}
      {error && (
        <p id={errorId} className={styles.fieldError}>
          {error}
        </p>
      )}
    </div>
  );
}

const SOCIAL = [
  { brand: "google", mark: "G", name: "Google" },
  { brand: "apple", mark: "A", name: "Apple" },
] as const;

/** Google / Apple buttons. Sign-in with them isn't wired up yet — clicking says so. */
export function SocialButtons({
  layout,
  onUnavailable,
}: {
  layout: "stack" | "row";
  onUnavailable: (message: string) => void;
}) {
  return (
    <div className={`${styles.social} ${layout === "row" ? styles.socialRow : ""}`}>
      {SOCIAL.map(({ brand, mark, name }) => (
        <button
          key={brand}
          type="button"
          className={styles.socialButton}
          onClick={() => onUnavailable(`${name} sign-in is coming soon — use your email for now.`)}
        >
          <span className={styles.socialMark} data-brand={brand} aria-hidden="true">
            {mark}
          </span>
          {layout === "stack" ? `Continue with ${name}` : name}
        </button>
      ))}
    </div>
  );
}

/** First message per field from an API validation error. */
export function firstErrors(fieldErrors: Record<string, string[] | undefined>) {
  return Object.fromEntries(
    Object.entries(fieldErrors).map(([field, messages]) => [field, messages?.[0]]),
  ) as Record<string, string | undefined>;
}
