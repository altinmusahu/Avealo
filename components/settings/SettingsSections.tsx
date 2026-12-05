"use client";

import { useMessages } from "@/lib/i18n/client";
import { isLocale, LOCALE_META, LOCALES } from "@/lib/i18n/config";
import { format } from "@/lib/i18n/format";
import { switchLocale, useRouter } from "@/lib/i18n/navigation";
import { useRef, useState } from "react";
import { Globe, Handset } from "@/components/ui/icons";
import { Badge } from "@/components/ui/Badge";
import { ProfileAvatar } from "@/components/ui/ProfileAvatar";
import { useComingSoon, useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { ActiveSession, SignInMethod } from "@/lib/account/types";
import { formatDate, formatRelative } from "@/lib/format";
import { PROFILE_PHOTO_MAX_BYTES, PROFILE_PHOTO_PATH, PROFILE_PHOTO_TYPES, profilePhotoVersion } from "@/lib/profile-photo";
import styles from "@/styles/settings/settings.module.css";

type ProfileFields = { firstName: string; lastName: string; phoneNumber: string };
type ProfileProps = ProfileFields & { name: string | null; email: string; initials: string; image: string | null };

export function ProfileSection({ name, email, initials, image, firstName, lastName, phoneNumber }: ProfileProps) {
  const router = useRouter();
  const toast = useToast();
  const photoInput = useRef<HTMLInputElement>(null);
  const firstNameInput = useRef<HTMLInputElement>(null);
  const [photoPending, setPhotoPending] = useState(false);
  const [photoError, setPhotoError] = useState<string>();
  const [lastPhoto, setLastPhoto] = useState<{ previous: string | null; current: string | null }>();
  const photo = lastPhoto && lastPhoto.previous === image ? lastPhoto.current : image;
  const [draft, setDraft] = useState<ProfileFields | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const fields = draft ?? { firstName, lastName, phoneNumber };
  const changedName = fields.firstName.trim() !== firstName || fields.lastName.trim() !== lastName;
  const changedPhone = fields.phoneNumber.trim() !== phoneNumber;

  async function changePhoto(file?: File) {
    setPhotoError(undefined);
    if (file && (!PROFILE_PHOTO_TYPES.includes(file.type) || file.size > PROFILE_PHOTO_MAX_BYTES)) {
      setPhotoError("Choose a JPEG, PNG, or WebP image up to 5 MB.");
      return;
    }
    setPhotoPending(true);
    try {
      const response = await fetch(PROFILE_PHOTO_PATH, file
        ? { method: "POST", body: file, headers: { "Content-Type": file.type } }
        : { method: "DELETE" });
      const payload = response.status === 204 ? null : await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.error?.message ?? "Please try again.");
      setLastPhoto({ previous: image, current: payload?.data?.image ?? null });
      toast(file ? "Profile photo updated" : "Profile photo removed");
      router.refresh();
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "Please try again.");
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
      ...(changedPhone && { phoneNumber: draft.phoneNumber.trim() || null }),
    } });
    setPending(false);
    if (!result.ok) {
      setError(result.error.fieldErrors.phoneNumber?.[0] ?? result.error.fieldErrors.nameParts?.[0] ?? result.error.message);
      return;
    }
    setDraft(null);
    toast("Profile saved");
    router.refresh();
  }

  return (
    <section id="profile" className={styles.profile} aria-labelledby="profile-title">
      <h2 id="profile-title" className={styles.cardTitle}>Account Information</h2>
      <p className={styles.cardLede}>Update your personal details and account settings.</p>
      <form className={styles.profileForm} data-editing={draft ? "true" : undefined} onSubmit={save}>
        <div className={styles.identity}>
          <div className={styles.photo}>
            {/* <span className={styles.avatar} aria-hidden="true">
              <ProfileAvatar image={photo} initials={initials} size={88} />
            </span> */}
            <span className={styles.avatar}>
                <ProfileAvatar image={photo} initials={initials} size={36} />
              </span>
            <input ref={photoInput} type="file" accept={PROFILE_PHOTO_TYPES.join(",")} hidden
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void changePhoto(file);
              }}
            />
            <button type="button" className={styles.camera} disabled={photoPending}
              aria-label={photoPending ? "Updating profile photo" : "Upload profile photo"} onClick={() => photoInput.current?.click()}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M3 7h4l2-3h6l2 3h4v13H3z" strokeLinejoin="round" /><circle cx="12" cy="13" r="3.5" />
              </svg>
            </button>
          </div>
          <div className={styles.identityBar}>
            <div className={styles.who}>
              <strong>{name || "Your profile"}</strong>
              <span>{email}</span>
              {draft && profilePhotoVersion(photo) && (
                <button type="button" className={styles.textButton} disabled={photoPending} onClick={() => void changePhoto()}>Remove photo</button>
              )}
            </div>
            {!draft && (
              <button className={styles.edit} type="button" onClick={() => {
                setError(undefined);
                setDraft({ firstName, lastName, phoneNumber });
                firstNameInput.current?.focus();
              }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                  <path d="m4 16-1 5 5-1L21 7a2 2 0 0 0-4-4L4 16Zm10-10 4 4" />
                </svg>
                Edit Profile
              </button>
            )}
          </div>
        </div>
        {photoError && <p className={styles.error} role="alert">{photoError}</p>}
        <div className={styles.fields}>
          {(["firstName", "lastName"] as const).map((field) => (
            <label key={field} className={styles.field}>
              {field === "firstName" ? "First name" : "Last name"}
              <input ref={field === "firstName" ? firstNameInput : undefined}
                className={styles.input} name={field} autoComplete={field === "firstName" ? "given-name" : "family-name"}
                value={fields[field]} maxLength={100} readOnly={!draft || pending} placeholder="Not set"
                onChange={(e) => setDraft({ ...fields, [field]: e.target.value })} />
            </label>
          ))}
          <label className={styles.field}>
            Email
            <input type="email" className={styles.input} value={email} readOnly />
          </label>
          <label className={styles.field}>
            Phone number
            <span className={styles.phoneField}>
              {fields.phoneNumber.startsWith("+41")
                ? <span className={styles.swissFlag} aria-hidden="true" />
                : <Handset width={21} height={21} />}
              <input className={styles.input} type="tel" name="phoneNumber" autoComplete="tel"
                value={fields.phoneNumber} placeholder={draft ? "Enter phone number" : "Not set"} maxLength={32} readOnly={!draft || pending}
                onChange={(e) => setDraft({ ...fields, phoneNumber: e.target.value })} />
            </span>
          </label>
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {draft && <div className={styles.formActions}>
          <button type="button" className={styles.outline} disabled={pending} onClick={() => { setDraft(null); setError(undefined); }}>Cancel</button>
          <button type="submit" className={styles.save} disabled={pending || (!changedName && !changedPhone)}>{pending ? "Saving…" : "Save changes"}</button>
        </div>}
      </form>
    </section>
  );
}

const PROVIDERS = {
  google: { name: "Google", mark: "G" },
  apple: { name: "Apple", mark: "A" },
  credential: { name: "Email & password", mark: null },
} as const;

export function SignInSection({ methods, notice }: { methods: SignInMethod[]; notice?: string }) {
  const comingSoon = useComingSoon();

  return (
    <section id="sign-in" className={styles.card} aria-labelledby="sign-in-title">
      <header>
        <h2 id="sign-in-title" className={styles.cardTitle}>
          Sign-in methods
        </h2>
        <p className={styles.cardLede}>Connect more than one so you never get locked out.</p>
      </header>

      {notice && <p role="status">{notice}</p>}
      <ul className={styles.rows}>
        {methods.map((method) => {
          const provider = PROVIDERS[method.provider];
          return (
            <li key={method.provider} className={styles.row}>
              <span className={styles.rowIcon} data-brand={method.provider} aria-hidden="true">
                {provider.mark ?? <LockIcon />}
              </span>
              <span className={styles.rowText}>
                <strong>{provider.name}</strong>
                <span>{describeMethod(method)}</span>
              </span>
              <span className={styles.rowActions}>
                {method.provider === "google" ? (
                  method.connected ? <Badge tone="green">Connected</Badge> : (
                    <a className={styles.outline} href="/api/auth/google/?link=1">Connect Google</a>
                  )
                ) : method.provider === "credential" ? (
                  <button type="button" className={styles.outline} onClick={() => comingSoon("Changing your password")}>
                    Change password
                  </button>
                ) : method.connected ? (
                  <>
                    <Badge tone="green">Connected</Badge>
                    <button type="button" className={styles.outline} onClick={() => comingSoon(`Disconnecting ${provider.name}`)}>
                      Disconnect
                    </button>
                  </>
                ) : (
                  <button type="button" className={styles.outline} onClick={() => comingSoon(`${provider.name} sign-in`)}>
                    Connect
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function describeMethod({ provider, connected, detail, updatedAt }: SignInMethod) {
  if (provider === "credential") {
    return updatedAt ? `Last changed ${formatRelative(updatedAt)}` : "Password set";
  }
  if (!connected) return "Not connected";
  return [detail, updatedAt && `connected ${formatDate(updatedAt)}`].filter(Boolean).join(" · ");
}

export function SessionsSection({ sessions }: { sessions: ActiveSession[] }) {
  const comingSoon = useComingSoon();

  return (
    <section id="sessions" className={styles.card} aria-labelledby="sessions-title">
      <header className={styles.cardHeader}>
        <div>
          <h2 id="sessions-title" className={styles.cardTitle}>
            Active sessions
          </h2>
          <p className={styles.cardLede}>Places where you’re signed in right now.</p>
        </div>
        <button
          type="button"
          className={`${styles.outline} ${styles.outlineDanger}`}
          onClick={() => comingSoon("Signing out other sessions")}
        >
          Sign out all others
        </button>
      </header>

      <ul className={styles.rows}>
        {sessions.map((session) => (
          <li key={session.id} className={styles.row}>
            <span className={styles.rowIcon} aria-hidden="true">
              <DeviceIcon kind={session.kind} />
            </span>
            <span className={styles.rowText}>
              <strong>
                {session.label}
                {session.current && <span className={styles.thisDevice}>This device</span>}
              </strong>
              <span className={styles.mono}>
                {session.ipAddress} ·{" "}
                {session.current ? "Active now" : `Last active ${formatRelative(session.lastActiveAt)}`}
              </span>
            </span>
            {!session.current && (
              <span className={styles.rowActions}>
                <button type="button" className={styles.outline} onClick={() => comingSoon("Signing out a session")}>
                  Sign out
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Each language in its own name, so people can find theirs whatever the page's language. */
const LANGUAGES = LOCALES.map((code) => ({ value: code, label: LOCALE_META[code].nativeName }));

const CURRENCY_CODES = ["EUR", "USD", "GBP", "CHF"] as const;

export function PreferencesSection({ locale, currency }: { locale: string; currency: string }) {
  const router = useRouter();
  const toast = useToast();
  const t = useMessages().settings.preferences;
  const [values, setValues] = useState({ locale, preferredCurrency: currency });
  const [pending, setPending] = useState(false);
  const currencies = CURRENCY_CODES.map((code) => ({ value: code, label: t.currencies[code] }));

  async function update(field: keyof typeof values, value: string, label: string) {
    const previous = values;
    setPending(true);
    setValues({ ...values, [field]: value });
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
      setValues(previous);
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

export function DeleteAccountSection() {
  const comingSoon = useComingSoon();

  return (
    <section id="delete" className={`${styles.card} ${styles.danger}`} aria-labelledby="delete-title">
      <div>
        <h2 id="delete-title" className={`${styles.cardTitle} ${styles.dangerTitle}`}>
          Delete account
        </h2>
        <p className={styles.cardLede}>
          This removes your profile and sign-in methods. Installed eSIMs keep working until they
          expire; receipts are kept as required by law.
        </p>
      </div>
      <button type="button" className={`btn btn--sm ${styles.deleteButton}`} onClick={() => comingSoon("Account deletion")}>
        Delete my account
      </button>
    </section>
  );
}

function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <rect x="3" y="7" width="10" height="7" rx="1.75" stroke="currentColor" strokeWidth="1.4" />
      <path d="M5.25 7V5a2.75 2.75 0 0 1 5.5 0v2" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function DeviceIcon({ kind }: { kind: ActiveSession["kind"] }) {
  if (kind === "desktop") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="2.5" y="3" width="11" height="7.5" rx="1.25" stroke="currentColor" strokeWidth="1.4" />
        <path d="M1 13h14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  const width = kind === "tablet" ? 9 : 7;
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <rect x={8 - width / 2} y="1.75" width={width} height="12.5" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M7.25 11.75h1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}
