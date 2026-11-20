"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { useComingSoon, useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import type { ActiveSession, PushDevice, SignInMethod } from "@/lib/account/types";
import { formatDate, formatRelative } from "@/lib/format";
import styles from "@/styles/settings/settings.module.css";

/* Profile, name and preferences save through PATCH /api/users/me. Everything
 * else shows mock data and says "coming soon" until its endpoint exists. */

type ProfileProps = { name: string | null; email: string; emailVerified: boolean; initials: string };

export function ProfileSection({ name, email, emailVerified, initials }: ProfileProps) {
  const router = useRouter();
  const toast = useToast();
  const comingSoon = useComingSoon();
  const [value, setValue] = useState(name ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const dirty = value.trim() !== (name ?? "");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const result = await api("/users/me", { method: "PATCH", body: { name: value.trim() || null } });
    setPending(false);
    if (!result.ok) {
      setError(result.error.fieldErrors.name?.[0] ?? result.error.message);
      return;
    }
    toast("Profile saved");
    router.refresh(); // updates the initials in the navbar
  }

  return (
    <section id="profile" className={styles.card} aria-labelledby="profile-title">
      <h2 id="profile-title" className={styles.cardTitle}>
        Profile
      </h2>

      <div className={styles.avatarRow}>
        <span className={styles.avatar} aria-hidden="true">
          {initials}
        </span>
        <button type="button" className={styles.outline} onClick={() => comingSoon("Photo upload")}>
          Upload photo
        </button>
        <button type="button" className={styles.textButton} onClick={() => comingSoon("Photo removal")}>
          Remove
        </button>
      </div>

      <form className={styles.profileForm} onSubmit={save}>
        <div className={styles.fields}>
          <label className={styles.field}>
            <span>Full name</span>
            <input
              className={styles.input}
              name="name"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoComplete="name"
              maxLength={100}
              aria-invalid={error ? true : undefined}
            />
            {error && <em className={styles.error}>{error}</em>}
          </label>
          <label className={styles.field}>
            <span>Email</span>
            <span className={styles.inputWrap}>
              <input className={styles.input} value={email} readOnly aria-readonly />
              {emailVerified && (
                <span className={styles.inputBadge}>
                  <Badge tone="green">Verified</Badge>
                </span>
              )}
            </span>
          </label>
        </div>
        <button type="submit" className={`btn btn--primary btn--sm ${styles.save}`} disabled={!dirty || pending}>
          {pending ? "Saving…" : "Save changes"}
        </button>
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

const LANGUAGES = [
  { value: "en", label: "English" },
  { value: "de", label: "Deutsch" },
  { value: "fr", label: "Français" },
  { value: "it", label: "Italiano" },
  { value: "sq", label: "Shqip" },
];

const CURRENCIES = [
  { value: "EUR", label: "EUR · €" },
  { value: "USD", label: "USD · $" },
  { value: "GBP", label: "GBP · £" },
  { value: "CHF", label: "CHF" },
];

export function PreferencesSection({ locale, currency }: { locale: string; currency: string }) {
  const router = useRouter();
  const toast = useToast();
  const [values, setValues] = useState({ locale, preferredCurrency: currency });

  async function update(field: "locale" | "preferredCurrency", value: string, label: string) {
    const previous = values[field];
    setValues((v) => ({ ...v, [field]: value }));
    const result = await api("/users/me", { method: "PATCH", body: { [field]: value } });
    if (result.ok) {
      toast(`${label} saved`);
      router.refresh();
    } else {
      setValues((v) => ({ ...v, [field]: previous }));
      toast(result.error.message, "error");
    }
  }

  return (
    <section id="preferences" className={styles.card} aria-labelledby="preferences-title">
      <h2 id="preferences-title" className={styles.cardTitle}>
        Preferences
      </h2>
      <div className={styles.fields}>
        <label className={styles.field}>
          <span>Language</span>
          <select
            className={`${styles.input} ${styles.select}`}
            value={values.locale}
            onChange={(e) => update("locale", e.target.value, "Language")}
          >
            {LANGUAGES.some((l) => l.value === values.locale) ? null : (
              <option value={values.locale}>{values.locale}</option>
            )}
            {LANGUAGES.map((language) => (
              <option key={language.value} value={language.value}>
                {language.label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          <span>Currency</span>
          <select
            className={`${styles.input} ${styles.select}`}
            value={values.preferredCurrency}
            onChange={(e) => update("preferredCurrency", e.target.value, "Currency")}
          >
            {CURRENCIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}

export function NotificationsSection({ devices }: { devices: PushDevice[] }) {
  const comingSoon = useComingSoon();

  return (
    <section id="notifications" className={styles.card} aria-labelledby="notifications-title">
      <header>
        <h2 id="notifications-title" className={styles.cardTitle}>
          Push notifications
        </h2>
        <p className={styles.cardLede}>Low-data warnings, expiry reminders and “your eSIM is ready”.</p>
      </header>

      {devices.length === 0 ? (
        <p className={styles.cardLede}>Install the Avealo app to get notifications on your phone.</p>
      ) : (
        <ul className={styles.rows}>
          {devices.map((device) => (
            <li key={device.id} className={styles.row}>
              <span className={`${styles.rowIcon} ${styles.platformTag}`} aria-hidden="true">
                {device.platform === "IOS" ? "iOS" : "AND"}
              </span>
              <span className={styles.rowText}>
                <strong>{device.name}</strong>
                <span>Avealo app · added {formatDate(device.addedAt)}</span>
              </span>
              <span className={styles.rowActions}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={device.enabled}
                  aria-label={`Notifications on ${device.name}`}
                  className={styles.switch}
                  onClick={() => comingSoon("Changing notification settings")}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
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
