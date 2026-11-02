import { Logo } from "@/components/Logo";
import styles from "./AuthSplit.module.css";

type AuthSplitProps = {
  /** Illustrated left panel; hidden on narrow screens. */
  panel: React.ReactNode;
  tone: "red" | "peach";
  children: React.ReactNode;
};

export function AuthSplit({ panel, tone, children }: AuthSplitProps) {
  return (
    <div className={styles.page}>
      <aside className={styles.panel} data-tone={tone}>
        <Logo href="/" className={styles.panelLogo} />
        {panel}
      </aside>

      <main className={styles.main}>
        <Logo href="/" className={styles.mobileLogo} />
        <div className={styles.form}>{children}</div>
      </main>
    </div>
  );
}
