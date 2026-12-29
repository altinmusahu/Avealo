"use client";

import { useApi, useMessages, useNamespace } from "@/lib/i18n/client";
import { isLocale, LOCALE_META, LOCALES } from "@/lib/i18n/config";
import { format, rich } from "@/lib/i18n/format";
import { switchLocale, useRouter } from "@/lib/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { Globe } from "@/components/ui/icons";
import { Badge } from "@/components/ui/Badge";
import { ProfileAvatar } from "@/components/ui/ProfileAvatar";
import { useToast } from "@/components/ui/Toast";
import { setCurrency, useCurrency } from "@/components/currency/Currency";
import { CURRENCIES, isDisplayCurrency } from "@/lib/currency";
import { PROFILE_PHOTO_MAX_BYTES, PROFILE_PHOTO_PATH, PROFILE_PHOTO_TYPES, profilePhotoVersion } from "@/lib/profile-photo";
import styles from "@/styles/settings/settings.module.css";

type ProfileFields = { firstName: string; lastName: string };
/** An email change waiting for the code sent to the new address. */
export type PendingEmail = { email: string; resendAvailableAt: string | null };
type ProfileProps = ProfileFields & {
  name: string | null;
  email: string;
  emailVerified: boolean;
  pendingEmail: PendingEmail | null;
  /** false: the account only signs in with Google, so it can set a password but not change one. */
  hasPassword: boolean;
  initials: string;
  image: string | null;
};

export function ProfileSection({
  name, email, emailVerified, pendingEmail, hasPassword, initials, image, firstName, lastName,
}: ProfileProps) {
  const t = useNamespace("profile");
  const { ui } = useMessages();
  const api = useApi();
  const router = useRouter();
  const toast = useToast();
  const photoInput = useRef<HTMLInputElement>(null);
  const firstNameInput = useRef<HTMLInputElement>(null);
  const [photoPending, setPhotoPending] = useState(false);
  const [photoError, setPhotoError] = useState<string>();
  const [lastPhoto, setLastPhoto] = useState<{ previous: string | null; current: string | null }>();
  const photo = lastPhoto && lastPhoto.previous === image ? lastPhoto.current : image;
  const [draft, setDraft] = useState<ProfileFields | null>(null);
  /** The email or password panel under the fields; a pending email change reopens its panel. */
  const [panel, setPanel] = useState<"email" | "password" | null>(pendingEmail ? "email" : null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const fields = draft ?? { firstName, lastName };
  const changedName = fields.firstName.trim() !== firstName || fields.lastName.trim() !== lastName;

  async function changePhoto(file?: File) {
    setPhotoError(undefined);
    if (file && (!PROFILE_PHOTO_TYPES.includes(file.type) || file.size > PROFILE_PHOTO_MAX_BYTES)) {
      setPhotoError(t.photo.invalid);
      return;
    }
    setPhotoPending(true);
    try {
      const response = await fetch(PROFILE_PHOTO_PATH, file
        ? { method: "POST", body: file, headers: { "Content-Type": file.type } }
        : { method: "DELETE" });
      const payload = response.status === 204 ? null : await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? ui.tryAgain);
      setLastPhoto({ previous: image, current: payload?.data?.image ?? null });
      toast(file ? t.photo.updated : t.photo.removed);
      router.refresh();
    } catch (error) {
      // fetch() throws a TypeError when offline.
      setPhotoError(error instanceof TypeError ? ui.networkError : (error as Error).message);
    } finally {
      setPhotoPending(false);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft || pending) return;
    setPending(true);
    setError(undefined);
    const result = await api("/users/me", { method: "PATCH", body: {
      ...(changedName && { nameParts: { firstName: draft.firstName, lastName: draft.lastName } }),
    } });
    setPending(false);
    if (!result.ok) {
      setError(result.error.fieldErrors.nameParts?.[0] ?? result.error.message);
      return;
    }
    setDraft(null);
    toast(t.saved);
    router.refresh();
  }

  return (
    <section id="profile" className={styles.profile} aria-labelledby="profile-title">
      <h2 id="profile-title" className={styles.cardTitle}>{t.title}</h2>
      <p className={styles.cardLede}>{t.lede}</p>
      <form className={styles.profileForm} data-editing={draft ? "true" : undefined} onSubmit={save}>
        <div className={styles.identity}>
          <div className={styles.photo}>
            <span className={styles.avatar} aria-hidden="true">
              <ProfileAvatar image={photo} initials={initials} size={88} />
            </span>
            <input ref={photoInput} type="file" accept={PROFILE_PHOTO_TYPES.join(",")} hidden
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void changePhoto(file);
              }}
            />
            <button type="button" className={styles.camera} disabled={photoPending}
              aria-label={photoPending ? t.photo.updating : t.photo.upload} onClick={() => photoInput.current?.click()}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M3 7h4l2-3h6l2 3h4v13H3z" strokeLinejoin="round" /><circle cx="12" cy="13" r="3.5" />
              </svg>
            </button>
          </div>
          <div className={styles.identityBar}>
            <div className={styles.who}>
              <strong>{name || t.yourProfile}</strong>
              <span>{email}</span>
              {draft && profilePhotoVersion(photo) && (
                <button type="button" className={styles.textButton} disabled={photoPending} onClick={() => void changePhoto()}>{t.photo.remove}</button>
              )}
            </div>
            {!draft && (
              <button className={styles.edit} type="button" onClick={() => {
                setError(undefined);
                setDraft({ firstName, lastName });
                firstNameInput.current?.focus();
              }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                  <path d="m4 16-1 5 5-1L21 7a2 2 0 0 0-4-4L4 16Zm10-10 4 4" />
                </svg>
                {t.edit}
              </button>
            )}
          </div>
        </div>
        {photoError && <p className={styles.error} role="alert">{photoError}</p>}
        <div className={styles.fields}>
          {(["firstName", "lastName"] as const).map((field) => (
            <label key={field} className={styles.field}>
              {t[field]}
              <input ref={field === "firstName" ? firstNameInput : undefined}
                className={styles.input} name={field} autoComplete={field === "firstName" ? "given-name" : "family-name"}
                value={fields[field]} maxLength={100} readOnly={!draft || pending} placeholder={t.notSet}
                onChange={(e) => setDraft({ ...fields, [field]: e.target.value })} />
            </label>
          ))}
          <div className={styles.field}>
            <span className={styles.fieldHead}>
              <label htmlFor="account-email">{t.emailField}</label>
              {emailVerified ? <Badge tone="green">{t.verified}</Badge> : <Badge tone="yellow">{t.notVerified}</Badge>}
            </span>
            <input id="account-email" type="email" className={styles.input} value={email} readOnly />
            {panel !== "email" && (
              <button type="button" className={`${styles.textButton} ${styles.fieldAction}`} onClick={() => setPanel("email")}>
                {t.changeEmail}
              </button>
            )}
          </div>
          <div className={styles.field}>
            <span className={styles.fieldHead}><label htmlFor="account-password">{t.password}</label></span>
            <input id="account-password" className={styles.input} readOnly
              value={hasPassword ? "••••••••••" : t.passwordGoogle} />
            {panel !== "password" && (
              <button type="button" className={`${styles.textButton} ${styles.fieldAction}`} onClick={() => setPanel("password")}>
                {hasPassword ? t.changePassword : t.setPassword}
              </button>
            )}
          </div>
        </div>
        {panel === "email" && <EmailChange key={pendingEmail?.email ?? ""} pending={pendingEmail} onClose={() => setPanel(null)} />}
        {panel === "password" && <PasswordChange hasPassword={hasPassword} email={email} onClose={() => setPanel(null)} />}
        {error && <p className={styles.error} role="alert">{error}</p>}
        {draft && <div className={styles.formActions}>
          <button type="button" className={styles.outline} disabled={pending} onClick={() => { setDraft(null); setError(undefined); }}>{t.cancel}</button>
          <button type="submit" className={styles.save} disabled={pending || !changedName}>{pending ? t.saving : t.save}</button>
        </div>}
      </form>
    </section>
  );
}

/**
 * "Change email": a code goes to the new address, and the account only moves
 * once it's entered. Lives inside the profile form, so its buttons are
 * type="button" and Enter is handled here instead of submitting the profile.
 */
function EmailChange({ pending, onClose }: { pending: PendingEmail | null; onClose: () => void }) {
  const t = useNamespace("profile");
  const api = useApi();
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState<"enter" | "code">(pending ? "code" : "enter");
  const [newEmail, setNewEmail] = useState(pending?.email ?? "");
  const [sentTo, setSentTo] = useState(pending?.email ?? "");
  const [code, setCode] = useState("");
  const [resendAt, setResendAt] = useState(pending?.resendAvailableAt ? Date.parse(pending.resendAvailableAt) : 0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const emailInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => {
    if (resendAt <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  useEffect(() => {
    if (step === "enter") emailInput.current?.focus();
    if (step === "code") codeInput.current?.focus();
  }, [step]);

  async function sendCode(to: string) {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    const result = await api<PendingEmail>("/users/me/email", { method: "POST", body: { email: to.trim() } });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.fieldErrors.email?.[0] ?? result.error.message);
      return;
    }
    setSentTo(result.data.email);
    setResendAt(result.data.resendAvailableAt ? Date.parse(result.data.resendAvailableAt) : 0);
    setNow(Date.now());
    setCode("");
    setStep("code");
  }

  async function confirm() {
    if (busy || code.length !== 6) return;
    setBusy(true);
    setError(undefined);
    const result = await api("/users/me/email/verify", { method: "POST", body: { code } });
    setBusy(false);
    if (!result.ok) {
      setError(result.error.fieldErrors.code?.[0] ?? result.error.message);
      return;
    }
    onClose();
    toast(t.email.changed);
    router.refresh();
  }

  async function cancel() {
    if (step === "code") await api("/users/me/email", { method: "DELETE" });
    onClose();
  }

  return (
    <div className={styles.changePanel} role="group" aria-labelledby="email-change-title">
      <strong id="email-change-title">{step === "enter" ? t.email.title : t.email.checkInbox}</strong>
      {step === "enter" ? (
        <>
          <p>{t.email.intro}</p>
          <label className={styles.field}>
            {t.email.newEmail}
            <input ref={emailInput} className={styles.input} type="email" autoComplete="email" maxLength={254}
              placeholder={t.email.placeholder} value={newEmail} disabled={busy}
              onChange={(e) => setNewEmail(e.target.value)} onKeyDown={onEnter(() => void sendCode(newEmail))} />
          </label>
        </>
      ) : (
        <>
          <p>
            {rich(t.email.sent, { b: (text) => <b className={styles.breakAll}>{text}</b> }, { email: sentTo })}{" "}
            <button type="button" className={styles.textButton} disabled={busy}
              onClick={() => { setError(undefined); setStep("enter"); }}>{t.email.useAnother}</button>
          </p>
          <label className={styles.field}>
            {t.email.code}
            <input ref={codeInput} className={`${styles.input} ${styles.codeInput}`} inputMode="numeric"
              autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code} disabled={busy}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} onKeyDown={onEnter(() => void confirm())} />
          </label>
        </>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.changePanelActions}>
        {step === "code" && (
          <button type="button" className={styles.textButton} disabled={busy || wait > 0} onClick={() => void sendCode(sentTo)}>
            {wait > 0 ? format(t.email.resendIn, { seconds: wait }) : t.email.resend}
          </button>
        )}
        <button type="button" className={styles.outline} disabled={busy} onClick={() => void cancel()}>{t.cancel}</button>
        {step === "enter" ? (
          <button type="button" className={styles.save} disabled={busy || !newEmail.trim()} onClick={() => void sendCode(newEmail)}>
            {busy ? t.sending : t.email.send}
          </button>
        ) : (
          <button type="button" className={styles.save} disabled={busy || code.length !== 6} onClick={() => void confirm()}>
            {busy ? t.email.verifying : t.email.verify}
          </button>
        )}
      </div>
    </div>
  );
}

/** Enter submits this panel's action instead of the profile form it sits in. */
const onEnter = (action: () => void) => (event: React.KeyboardEvent) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  action();
};

/**
 * Password change with the current password. Without it (forgotten, or an
 * account that only uses Google) the user gets an emailed reset link instead:
 * a stolen session alone can't change or add a password.
 */
function PasswordChange({ hasPassword, email, onClose }: { hasPassword: boolean; email: string; onClose: () => void }) {
  const t = useNamespace("profile");
  const p = t.passwordForm;
  const api = useApi();
  const toast = useToast();
  const [values, setValues] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [errors, setErrors] = useState<{ currentPassword?: string; newPassword?: string; confirm?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  const firstInput = useRef<HTMLInputElement>(null);

  useEffect(() => firstInput.current?.focus(), []);

  async function save() {
    if (busy) return;
    const next: typeof errors = {};
    if (!values.currentPassword) next.currentPassword = p.enterCurrent;
    if (values.newPassword.length < 8) next.newPassword = p.tooShort;
    else if (values.confirm !== values.newPassword) next.confirm = p.mismatch;
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    const result = await api<{ signedOutSessions: number }>("/users/me/password", {
      method: "POST",
      body: { currentPassword: values.currentPassword, newPassword: values.newPassword },
    });
    setBusy(false);
    if (!result.ok) {
      const { fieldErrors, message } = result.error;
      const field = { currentPassword: fieldErrors.currentPassword?.[0], newPassword: fieldErrors.newPassword?.[0] };
      setErrors(field.currentPassword || field.newPassword ? field : { form: message });
      return;
    }
    onClose();
    toast(result.data.signedOutSessions > 0 ? p.changedOthers : p.changed);
  }

  async function sendLink() {
    if (busy) return;
    setBusy(true);
    setErrors({});
    const result = await api("/users/me/password/set-link", { method: "POST" });
    setBusy(false);
    if (!result.ok) {
      setErrors({ form: result.error.message });
      return;
    }
    setLinkSent(true);
  }

  if (linkSent) {
    return (
      <div className={styles.changePanel} role="status" aria-labelledby="password-change-title">
        <strong id="password-change-title">{p.linkTitle}</strong>
        <p>
          {rich(p.linkSent, { b: (text) => <b className={styles.breakAll}>{text}</b> }, { email })}
          {hasPassword && ` ${p.linkSignOut}`}
        </p>
        <div className={styles.changePanelActions}>
          <button type="button" className={styles.save} onClick={onClose}>{p.done}</button>
        </div>
      </div>
    );
  }

  if (!hasPassword) {
    return (
      <div className={styles.changePanel} role="group" aria-labelledby="password-change-title">
        <strong id="password-change-title">{t.setPassword}</strong>
        <p>{rich(p.googleIntro, { b: (text) => <b className={styles.breakAll}>{text}</b> }, { email })}</p>
        {errors.form && <p className={styles.error} role="alert">{errors.form}</p>}
        <div className={styles.changePanelActions}>
          <button type="button" className={styles.outline} disabled={busy} onClick={onClose}>{t.cancel}</button>
          <button type="button" className={styles.save} disabled={busy} onClick={() => void sendLink()}>
            {busy ? t.sending : p.emailLink}
          </button>
        </div>
      </div>
    );
  }

  const input = (name: keyof typeof values, label: string, autoComplete: string) => (
    <label className={styles.field}>
      {label}
      <input ref={name === "currentPassword" ? firstInput : undefined} className={styles.input} type="password"
        autoComplete={autoComplete} maxLength={128} value={values[name]} disabled={busy}
        aria-invalid={errors[name] ? true : undefined}
        onChange={(e) => { setValues({ ...values, [name]: e.target.value }); setErrors({ ...errors, [name]: undefined }); }}
        onKeyDown={onEnter(() => void save())} />
      {errors[name] && <span className={styles.fieldError} role="alert">{errors[name]}</span>}
    </label>
  );

  return (
    <div className={styles.changePanel} role="group" aria-labelledby="password-change-title">
      <strong id="password-change-title">{p.title}</strong>
      <p>{p.intro}</p>
      {/* Lets password managers attach the new password to this account. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      {input("currentPassword", p.current, "current-password")}
      <button type="button" className={`${styles.textButton} ${styles.forgotPassword}`} disabled={busy} onClick={() => void sendLink()}>
        {p.forgot}
      </button>
      <div className={styles.passwordPair}>
        {input("newPassword", p.new, "new-password")}
        {input("confirm", p.confirm, "new-password")}
      </div>
      {errors.form && <p className={styles.error} role="alert">{errors.form}</p>}
      <div className={styles.changePanelActions}>
        <button type="button" className={styles.outline} disabled={busy} onClick={onClose}>{t.cancel}</button>
        <button type="button" className={styles.save} disabled={busy} onClick={() => void save()}>
          {busy ? t.saving : t.changePassword}
        </button>
      </div>
    </div>
  );
}

/** Each language in its own name, so people can find theirs whatever the page's language. */
const LANGUAGES = LOCALES.map((code) => ({ value: code, label: LOCALE_META[code].nativeName }));

export function PreferencesSection({ locale }: { locale: string }) {
  const router = useRouter();
  const toast = useToast();
  const api = useApi();
  const t = useMessages().settings.preferences;
  const { currency } = useCurrency();
  const [language, setLanguage] = useState(locale);
  const values = { locale: language, preferredCurrency: currency };
  const [pending, setPending] = useState(false);
  const currencies = CURRENCIES.map((code) => ({ value: code, label: t.currencies[code] }));

  async function update(field: keyof typeof values, value: string, label: string) {
    const previous = values;
    setPending(true);
    if (field === "locale") setLanguage(value);
    else if (isDisplayCurrency(value)) setCurrency(value);
    const result = await api("/users/me", { method: "PATCH", body: { [field]: value } });
    if (result.ok && field === "locale" && isLocale(value)) {
      // Reload this page in the new language (the toast would be in the old one).
      return switchLocale(value);
    }
    setPending(false);
    if (result.ok) {
      toast(format(t.saved, { label }));
      router.refresh();
    } else {
      setLanguage(previous.locale);
      if (field === "preferredCurrency") setCurrency(previous.preferredCurrency);
      toast(result.error.message, "error");
    }
  }

  return (
    <section id="preferences" className={styles.preferences} aria-labelledby="preferences-title">
      <h2 id="preferences-title" className={styles.cardTitle}>{t.title}</h2>
      <p className={styles.cardLede}>{t.lede}</p>
      <div className={styles.prefGrid}>
        {([
          { field: "locale", label: t.language, options: LANGUAGES, icon: Globe },
          { field: "preferredCurrency", label: t.currency, options: currencies, icon: Coins },
        ] as const).map(({ field, label, options, icon: Icon }) => (
          <div className={styles.preference} key={field}>
            <span className={styles.prefIcon}><Icon width={27} height={27} aria-hidden="true" /></span>
            <label className={styles.field}>
              {label}
              <select className={`${styles.input} ${styles.select}`} value={values[field]} disabled={pending}
                onChange={(e) => void update(field, e.target.value, label)}>
                {!options.some((item) => item.value === values[field]) && <option value={values[field]}>{values[field]}</option>}
                {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
          </div>
        ))}
      </div>
    </section>
  );
}

function Coins(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
      <ellipse cx="15.5" cy="5" rx="5.5" ry="2.5" />
      <path d="M10 5v4m11-4v10c0 1.4-2.5 2.5-5.5 2.5M21 8.5c0 1.4-2.5 2.5-5.5 2.5M21 12c0 1.4-2.5 2.5-5.5 2.5" />
      <ellipse cx="8" cy="12" rx="5.5" ry="2.5" />
      <path d="M2.5 12v7c0 3.3 11 3.3 11 0v-7M2.5 15.5c0 3.3 11 3.3 11 0" />
    </svg>
  );
}
