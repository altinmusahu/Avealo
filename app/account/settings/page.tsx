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
import styles from "@/styles/settings/settings.module.css";
import { getAccountSettings } from "@/lib/account/mock";
import { initials } from "@/lib/format";
import { requireAccountUser } from "@/server/modules/auth/auth.guard";
import { authService } from "@/server/container";
import { UserRole } from "@/lib/generated/prisma/enums";

export const metadata: Metadata = { title: "Account settings" };

export default async function SettingsPage({ searchParams }: PageProps<"/account/settings">) {
  const user = await requireAccountUser("/account/settings");
  const [{ signInMethods, sessions, pushDevices }, googleAccount, { google }] = await Promise.all([
    getAccountSettings(user.id),
    authService.findGoogleAccount(user.id),
    searchParams,
  ]);
  const methods = signInMethods.filter((method) => method.provider !== "google");
  if (user.role === UserRole.CUSTOMER) {
    methods.unshift({
      provider: "google", connected: Boolean(googleAccount), detail: null,
      updatedAt: googleAccount?.createdAt ?? null,
    });
  }
  const googleNotice = google === "linked" ? "Google is now connected to your Avealo account."
    : google === "cancelled" ? "Connecting Google was cancelled."
    : google === "link-failed" || google === "failed"
      ? "Google could not be connected. Choose a Google account with the same email as your Avealo account."
      : undefined;

  return (
    <main className={`container ${styles.page}`}>
      <h1 className={styles.title}>
        <span className="display">Account</span> <span className="accent">settings</span>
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
          <SignInSection methods={methods} notice={googleNotice} />
          <SessionsSection sessions={sessions} />
          <PreferencesSection locale={user.locale} currency={user.preferredCurrency} />
          <NotificationsSection devices={pushDevices} />
          <DeleteAccountSection />
        </div>
      </div>
    </main>
  );
}
