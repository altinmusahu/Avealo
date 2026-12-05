import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { Logo } from "@/components/ui/Logo";
import styles from "@/styles/auth/auth-split.module.css";
type AuthSplitProps = {
  mode: "login" | "signup" | "reset";
  switchHref?: string;
  children: React.ReactNode;
};
export function AuthSplit({ mode, switchHref, children }: AuthSplitProps) {
  const signup = mode === "signup";
  return (
    <div className={styles.page}>
      <div className={styles.card} data-mode={mode}>
        <header className={styles.header}>
          <Logo href="/" animated />
          <p>
            <span>
              {signup
                ? "Already have an account?"
                : mode === "reset"
                  ? "Remembered it?"
                  : "Don’t have an account?"}
            </span>
            <Link href={switchHref ?? (mode === "login" ? "/sign-up/" : "/login/")}>
              {mode === "login" ? "Sign up" : "Log in"}
            </Link>
          </p>
        </header>
        <main className={styles.main}>{children}</main>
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
