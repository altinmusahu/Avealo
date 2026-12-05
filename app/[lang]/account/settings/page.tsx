import type { Metadata } from "next";
import { Link } from "@/lib/i18n/navigation";
import { SettingsNav } from "@/components/settings/SettingsNav";
import {
  DeleteAccountSection,
  PreferencesSection,
  ProfileSection,
  SessionsSection,
  SignInSection,
} from "@/components/settings/SettingsSections";
import { PaymentMethods } from "@/components/ui/PaymentMethods";
import { getAccountSettings } from "@/lib/account/mock";
import { initials } from "@/lib/format";
import { UserRole } from "@/lib/generated/prisma/enums";
import { requireAccountUser } from "@/server/modules/auth/auth.guard";
import { authService } from "@/server/container";
import styles from "@/styles/settings/settings.module.css";

export const metadata: Metadata = { title: "Account settings" };

export default async function SettingsPage({ searchParams }: PageProps<"/[lang]/account/settings">) {
  const [user, { section, google }] = await Promise.all([requireAccountUser("/account/settings"), searchParams]);
  const active = google ? "security"
    : section === "security" || section === "payments" || section === "notifications" || section === "preferences"
      ? section : "account";
  const [first = "", ...rest] = (user.name ?? "").trim().split(/\s+/);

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
                phoneNumber={user.phoneNumber ?? ""}
                image={user.image}
                initials={initials(user.name, user.email)}
              />
            )}
            {(active === "account" || active === "preferences") && (
              <PreferencesSection locale={user.locale} currency={user.preferredCurrency} />
            )}
            {active === "security" && <SecuritySettings userId={user.id} customer={user.role === UserRole.CUSTOMER} google={google} />}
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

async function SecuritySettings({ userId, customer, google }: { userId: string; customer: boolean; google?: string | string[] }) {
  const [{ signInMethods, sessions }, googleAccount] = await Promise.all([
    getAccountSettings(userId),
    authService.findGoogleAccount(userId),
  ]);
  const methods = signInMethods.filter((method) => method.provider !== "google");
  if (customer) {
    methods.unshift({
      provider: "google", connected: Boolean(googleAccount), detail: null,
      updatedAt: googleAccount?.createdAt ?? null,
    });
  }
  const notice = google === "linked" ? "Google is now connected to your Avealo account."
    : google === "cancelled" ? "Connecting Google was cancelled."
    : google === "link-failed" || google === "failed"
      ? "Google could not be connected. Choose a Google account with the same email as your Avealo account."
      : undefined;

  return (
    <>
      <SignInSection methods={methods} notice={notice} />
      <SessionsSection sessions={sessions} />
      <DeleteAccountSection />
    </>
  );
}
