import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import { SettingsNav } from "@/components/settings/SettingsNav";
import { PreferencesSection, ProfileSection } from "@/components/settings/SettingsSections";
import { PaymentMethods } from "@/components/ui/PaymentMethods";
import { initials } from "@/lib/format";
import { requireAccountUser } from "@/server/modules/auth/auth.guard";
import { authService, emailChangeService } from "@/server/container";
import styles from "@/styles/settings/settings.module.css";

export const metadata: Metadata = { title: "Account settings" };

export default async function SettingsPage({ searchParams }: PageProps<"/[lang]/account/settings">) {
  const [user, { section }] = await Promise.all([requireAccountUser("/account/settings"), searchParams]);
  const active = section === "payments" || section === "notifications" || section === "preferences" ? section : "account";
  const [first = "", ...rest] = (user.name ?? "").trim().split(/\s+/);
  const [pendingEmail, hasPassword] = active === "account"
    ? await Promise.all([emailChangeService.getPending(user), authService.hasPassword(user.id)])
    : [null, false];

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.layout}>
          <SettingsNav active={active} />
          <div className={styles.sections}>
            {active === "account" && (
              <ProfileSection
                name={user.name}
                firstName={user.firstName ?? first}
                lastName={user.lastName ?? rest.join(" ")}
                email={user.email}
                emailVerified={user.emailVerified}
                pendingEmail={pendingEmail && {
                  email: pendingEmail.email,
                  resendAvailableAt: pendingEmail.resendAvailableAt?.toISOString() ?? null,
                }}
                hasPassword={hasPassword}
                image={user.image}
                initials={initials(user.name, user.email)}
              />
            )}
            {(active === "account" || active === "preferences") && (
              <PreferencesSection locale={user.locale} currency={user.preferredCurrency} />
            )}
            {active === "payments" && (
              <section className={styles.card}>
                <h2 className={styles.cardTitle}>Payment Methods</h2>
                <p className={styles.cardLede}>Choose your payment method at checkout.</p>
                <PaymentMethods />
                <Link className={styles.inlineLink} href="/account/esims/#recent-orders-title">View recent orders and invoices</Link>
              </section>
            )}
            {active === "notifications" && (
              <section className={styles.card}>
                <h2 className={styles.cardTitle}>Notifications</h2>
                <p className={styles.cardLede}>Your eSIM installation details and receipts are sent by email.</p>
                <label className={styles.field}>Account email<input className={styles.input} value={user.email} readOnly /></label>
              </section>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

