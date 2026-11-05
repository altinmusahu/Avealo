"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "@/components/ui/icons";
import { api } from "@/lib/api";
import styles from "@/styles/auth/auth-form.module.css";
import { Field, SocialButtons, firstErrors } from "./fields";
import { ROUTES } from "@/lib/routes";

const CURRENCIES = [
  { value: "EUR", label: "€ EUR" },
  { value: "USD", label: "$ USD" },
  { value: "GBP", label: "£ GBP" },
  { value: "CHF", label: "CHF" },
] as const;

type Notice = { tone: "error" | "info"; text: string };

/** `afterVerify`: where to land once the email is verified, e.g. "/esim/japan/". */
export function SignUpForm({ afterVerify }: { afterVerify: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setNotice(null);
    setErrors({});

    const name = String(form.get("name") ?? "").trim();
    const result = await api("/auth/sign-up", {
      body: {
        name: name || undefined,
        email: form.get("email"),
        password: form.get("password"),
        preferredCurrency: form.get("preferredCurrency"),
        acceptTerms: form.get("acceptTerms") === "on",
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

    router.replace(`/verify-email?next=${encodeURIComponent(afterVerify)}`);
    router.refresh();
  }

  return (
    <>
      <h1 className={`${styles.title} ${styles.titleLong}`}>
        <span className="display">Create your</span> <span className="accent">account</span>
      </h1>
      <p className={styles.subtitle}>
        Already travelling with us?{" "}
        <Link href="/login" className={styles.link}>
          Log in
        </Link>
      </p>

      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <SocialButtons layout="row" onUnavailable={(text) => setNotice({ tone: "info", text })} />
        <p className={styles.divider}>or sign up with email</p>

        {notice && (
          <p className={styles.alert} data-tone={notice.tone} role={notice.tone === "error" ? "alert" : "status"}>
            {notice.text}
          </p>
        )}

        <Field
          label="Full name"
          name="name"
          autoComplete="name"
          placeholder="Lea Berisha"
          error={errors.name}
        />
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
          autoComplete="new-password"
          placeholder="At least 8 characters"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          hint={password && <StrengthMeter password={password} />}
        />

        <div className={styles.field}>
          <span className={styles.label} id="currency-label">
            Preferred currency
          </span>
          <fieldset className={styles.segmented} aria-labelledby="currency-label">
            {CURRENCIES.map(({ value, label }) => (
              <label key={value} className={styles.segment}>
                <input
                  type="radio"
                  name="preferredCurrency"
                  value={value}
                  defaultChecked={value === "EUR"}
                />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
        </div>

        <div className={styles.field}>
          <label className={styles.check}>
            <input
              type="checkbox"
              name="acceptTerms"
              aria-invalid={errors.acceptTerms ? true : undefined}
            />
            <span>
              I agree to the <Link href={ROUTES.terms}>Terms</Link> and{" "}
              <Link href={ROUTES.privacy}>Privacy Policy</Link>
            </span>
          </label>
          {errors.acceptTerms && <p className={styles.fieldError}>{errors.acceptTerms}</p>}
        </div>

        <button type="submit" className={`btn btn--primary ${styles.submit}`} disabled={pending}>
          {pending ? "Creating your account…" : "Create account"}
          {!pending && <ArrowRight />}
        </button>
      </form>
    </>
  );
}

const STRENGTH = [
  { label: "Too short", color: "var(--red)" },
  { label: "Weak", color: "var(--red)" },
  { label: "Fair", color: "#d18b12" },
  { label: "Strong", color: "#23874f" },
  { label: "Very strong", color: "#23874f" },
];

/** Rough guide only — the server enforces the real rule (8–128 characters). */
function passwordScore(password: string) {
  if (password.length < 8) return 0;
  let score = 1;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score++;
  return score;
}

function StrengthMeter({ password }: { password: string }) {
  const score = passwordScore(password);
  const { label, color } = STRENGTH[score];

  return (
    <div className={styles.strength} style={{ "--strength-color": color } as React.CSSProperties}>
      {[1, 2, 3, 4].map((step) => (
        <span key={step} className={styles.strengthBar} data-on={score >= step || undefined} />
      ))}
      <span className={styles.strengthLabel} aria-live="polite">
        {label}
      </span>
    </div>
  );
}
