import type { Metadata } from "next";
import { SettingsNav } from "@/components/settings/SettingsNav";
import {
  DeleteAccountSection,
  NotificationsSection,
  PreferencesSection,
  ProfileSection,
  SessionsSection,
  SignInSection,
} from "@/components/settings/SettingsSections";
import styles from "@/components/settings/Settings.module.css";
import { getAccountSettings } from "@/lib/account/mock";
import { initials } from "@/lib/format";
import { requireAccountUser } from "@/server/modules/auth/auth.guard";

export const metadata: Metadata = { title: "Account settings · Route66 eSIM" };

export default async function SettingsPage() {
  const user = await requireAccountUser("/account/settings");
  const { signInMethods, sessions, pushDevices } = await getAccountSettings(user.id);

  return (
    <main className={`container ${styles.page}`}>
      <h1 className={styles.title}>
        <span className="display">Account</span> <span className="serif">settings</span>
      </h1>

      <div className={styles.layout}>
        <SettingsNav />
        <div className={styles.sections}>
          <ProfileSection
            name={user.name}
            email={user.email}
            emailVerified={user.emailVerified}
            initials={initials(user.name, user.email)}
          />
          <SignInSection methods={signInMethods} />
          <SessionsSection sessions={sessions} />
          <PreferencesSection locale={user.locale} currency={user.preferredCurrency} />
          <NotificationsSection devices={pushDevices} />
          <DeleteAccountSection />
        </div>
      </div>
    </main>
  );
}
