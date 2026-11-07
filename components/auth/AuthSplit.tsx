import Image from "next/image";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import styles from "@/styles/auth/auth-split.module.css";
type AuthSplitProps = {
  mode: "login" | "signup";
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
              {signup ? "Already have an account?" : "Don’t have an account?"}
            </span>
            <Link href={switchHref ?? (signup ? "/login/" : "/sign-up/")}>
              {signup ? "Log in" : "Sign up"}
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
