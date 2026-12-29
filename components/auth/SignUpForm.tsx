"use client";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { useState } from "react";
import { ArrowRight, Check } from "@/components/ui/icons";
import { DEFAULT_CURRENCY, readCurrencyCookie } from "@/lib/currency";
import { useApi, useNamespace } from "@/lib/i18n/client";
import { rich } from "@/lib/i18n/format";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/auth/auth-form.module.css";
import { Field, SocialButtons, firstErrors, type GoogleNotice } from "./fields";
type Notice = { tone: "error" | "info"; text: string };
export function SignUpForm({ afterVerify, plan, googleNotice }: {
  afterVerify: string;
  plan?: string;
  googleNotice?: GoogleNotice;
}) {
  const t = useNamespace("auth");
  const api = useApi();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(
    googleNotice ? { tone: "error", text: t.googleNotice[googleNotice] } : null,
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
        firstName: firstName ? undefined : t.register.firstNameMissing,
        lastName: lastName ? undefined : t.register.lastNameMissing,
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
        {t.register.title}
      </h1>
      <p className={styles.subtitle}>
        {t.register.subtitle}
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
            label={t.register.firstName}
            name="firstName"
            autoComplete="given-name"
            placeholder={t.register.firstNamePlaceholder}
            required
            maxLength={50}
            error={errors.firstName}
          />
          <Field
            label={t.register.lastName}
            name="lastName"
            autoComplete="family-name"
            placeholder={t.register.lastNamePlaceholder}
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
          autoComplete="new-password"
          placeholder={t.register.passwordPlaceholder}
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
          {pending ? t.register.pending : t.register.submit}
          {!pending && <ArrowRight width={21} height={21} />}
        </button>
        <p className={styles.divider}>{t.orContinue}</p>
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
              {rich(t.register.agree, {
                terms: (text) => <Link href={ROUTES.terms}>{text}</Link>,
                privacy: (text) => <Link href={ROUTES.privacy}>{text}</Link>,
              })}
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
  const t = useNamespace("auth").register.guidance;
  const checks = [
    { label: t.length, met: password.length >= 8 },
    { label: t.number, met: /\d/.test(password) },
    { label: t.letter, met: /[a-z]/i.test(password) },
  ];
  return (
    <ul
      className={styles.requirements}
      aria-label={t.label}
    >
      {checks.map((check) => (
        <li key={check.label} data-met={check.met}>
          <Check />
          <span>{check.label}</span>
          <span className="visually-hidden">
            {check.met ? t.met : t.notMet}
          </span>
        </li>
      ))}
    </ul>
  );
}
