import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { PageMessages } from "@/components/i18n/PageMessages";
import { getMessages, localizeHref } from "@/lib/i18n/server";
import { Logo } from "@/components/ui/Logo";
import styles from "@/styles/auth/auth-split.module.css";
type AuthSplitProps = {
  mode: "login" | "signup" | "reset";
  switchHref?: string;
  children: React.ReactNode;
};
export async function AuthSplit({ mode, switchHref, children }: AuthSplitProps) {
  const { auth: t, ui } = await getMessages();
  return (
    <div className={styles.page}>
      <div className={styles.card} data-mode={mode}>
        <header className={styles.header}>
          <Logo href={await localizeHref("/")} label={ui.logoHome} animated />
          <p>
            <span>{mode === "signup" ? t.haveAccount : mode === "reset" ? t.remembered : t.noAccount}</span>
            <Link href={switchHref ?? (mode === "login" ? "/sign-up/" : "/login/")}>
              {mode === "login" ? t.signUp : t.logIn}
            </Link>
          </p>
        </header>
        <main className={styles.main}>
          <PageMessages namespaces={["auth"]}>{children}</PageMessages>
        </main>
        <div className={styles.landscape} aria-hidden="true">
          <Image
            src="/images/backg.png"
            alt=""
            fill
            sizes="(max-width: 680px) 100vw, 640px"
            priority
          />
        </div>
      </div>
    </div>
  );
}
