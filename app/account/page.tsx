import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { requireAccountUser } from "@/server/modules/auth/auth.guard";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "Overview · Route66 eSIM" };

// Placeholder until the dashboard phase: proves the guarded area works end to end.
export default async function AccountPage() {
  const user = await requireAccountUser();
  const firstName = user.name?.split(" ")[0] ?? "traveler";

  return (
    <main className={`container ${styles.page}`}>
      <header className={styles.header}>
        <Logo href="/" />
        <SignOutButton className="btn btn--sm">Sign out</SignOutButton>
      </header>
      <h1 className={styles.title}>
        <span className="display">Hi, {firstName}.</span>{" "}
        <span className="serif">where to next?</span>
      </h1>
      <p className={styles.note}>Signed in as {user.email}. Your eSIMs and orders will appear here.</p>
    </main>
  );
}
