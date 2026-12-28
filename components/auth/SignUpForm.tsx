"use client";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useState } from "react";
import { ArrowRight, Check } from "@/components/ui/icons";
import { DEFAULT_CURRENCY, readCurrencyCookie } from "@/lib/currency";
import { api } from "@/lib/api";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/auth/auth-form.module.css";
import { Field, SocialButtons, firstErrors } from "./fields";
type Notice = { tone: "error" | "info"; text: string };
export function SignUpForm({ afterVerify, plan, googleNotice }: {
  afterVerify: string;
  plan?: string;
  googleNotice?: string;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(
    googleNotice ? { tone: "error", text: googleNotice } : null,
  );
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setNotice(null);
    setErrors({});
    const firstName = String(form.get("firstName") ?? "").trim();
    const lastName = String(form.get("lastName") ?? "").trim();
    if (!firstName || !lastName) {
      setErrors({
        firstName: firstName ? undefined : "Enter your first name",
        lastName: lastName ? undefined : "Enter your last name",
      });
      return;
    }
    setPending(true);
    const result = await api("/auth/sign-up", {
      body: {
        name: `${firstName} ${lastName}`,
        email: form.get("email"),
        password: form.get("password"),
        preferredCurrency: readCurrencyCookie() ?? DEFAULT_CURRENCY,
        acceptTerms: form.get("acceptTerms") === "on",
      },
    });
    if (!result.ok) {
      setPending(false);
      setErrors(firstErrors(result.error.fieldErrors));
      if (result.error.code !== "VALIDATION_ERROR")
        setNotice({ tone: "error", text: result.error.message });
      return;
    }
    router.replace(`/verify-email?next=${encodeURIComponent(afterVerify)}`);
    router.refresh();
  }
  return (
    <>
      <h1 className={`${styles.title} ${styles.titleLong}`}>
        Create your account
      </h1>
      <p className={styles.subtitle}>
        Sign up to buy eSIMs, track your orders,
        <br />
        and enjoy a faster checkout.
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
        <div className={styles.nameRow}>
          <Field
            label="First name"
            name="firstName"
            autoComplete="given-name"
            placeholder="Enter your first name"
            required
            maxLength={50}
            error={errors.firstName}
          />
          <Field
            label="Last name"
            name="lastName"
            autoComplete="family-name"
            placeholder="Enter your last name"
            required
            maxLength={50}
            error={errors.lastName}
          />
        </div>
        {errors.name && (
          <p className={styles.fieldError} role="alert">
            {errors.name}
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
          autoComplete="new-password"
          placeholder="Create a password"
          required
          minLength={8}
          maxLength={128}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          hint={<PasswordGuidance password={password} />}
        />
        <button
          type="submit"
          className={`btn btn--primary ${styles.submit}`}
          disabled={pending}
        >
          {pending ? "Creating your account…" : "Create account"}
          {!pending && <ArrowRight width={21} height={21} />}
        </button>
        <p className={styles.divider}>or continue with</p>
        <SocialButtons
          layout="row"
          next={afterVerify === ROUTES.destinations ? ROUTES.accountHome : afterVerify}
          signup
          plan={plan}
          onUnavailable={(text) => setNotice({ tone: "info", text })}
        />
        <div className={styles.field}>
          <label className={`${styles.check} ${styles.terms}`}>
            <input
              type="checkbox"
              name="acceptTerms"
              required
              aria-invalid={errors.acceptTerms ? true : undefined}
              aria-describedby={errors.acceptTerms ? "terms-error" : undefined}
            />
            <span>
              I agree to the <Link href={ROUTES.terms}>Terms of Service</Link>{" "}
              and <Link href={ROUTES.privacy}>Privacy Policy</Link>.
            </span>
          </label>
          {errors.acceptTerms && (
            <p id="terms-error" className={styles.fieldError}>
              {errors.acceptTerms}
            </p>
          )}
        </div>
      </form>
    </>
  );
}
function PasswordGuidance({ password }: { password: string }) {
  const checks = [
    { label: "At least 8 characters", met: password.length >= 8 },
    { label: "One number", met: /\d/.test(password) },
    { label: "One letter", met: /[a-z]/i.test(password) },
  ];
  return (
    <ul
      className={styles.requirements}
      aria-label="Password guidance: 8 characters required; a number and a letter recommended"
    >
      {checks.map((check) => (
        <li key={check.label} data-met={check.met}>
          <Check />
          <span>{check.label}</span>
          <span className="visually-hidden">
            {check.met ? ", met" : ", not yet met"}
          </span>
        </li>
      ))}
    </ul>
  );
}
