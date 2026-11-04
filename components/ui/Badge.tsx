import styles from "@/styles/ui/badge.module.css";

export type BadgeTone = "green" | "blue" | "yellow" | "neutral" | "red";

export function Badge({ tone, children }: { tone: BadgeTone; children: React.ReactNode }) {
  return (
    <span className={styles.badge} data-tone={tone}>
      <i className={styles.dot} aria-hidden="true" />
      {children}
    </span>
  );
}
