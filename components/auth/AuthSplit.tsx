import { Logo } from "@/components/ui/Logo";
import styles from "@/styles/auth/auth-split.module.css";

type AuthSplitProps = {
  /** Illustrated left panel; hidden on narrow screens. */
  panel: React.ReactNode;
  tone: "brand" | "light";
  children: React.ReactNode;
};

export function AuthSplit({ panel, tone, children }: AuthSplitProps) {
  return (
    <div className={styles.page}>
      <aside className={styles.panel} data-tone={tone}>
        <Logo href="/" className={styles.panelLogo} tone={tone === "brand" ? "light" : "dark"} />
        {panel}
      </aside>

      <main className={styles.main}>
        <Logo href="/" className={styles.mobileLogo} />
        <div className={styles.form}>{children}</div>
      </main>
    </div>
  );
}
