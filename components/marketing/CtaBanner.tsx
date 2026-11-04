import styles from "@/styles/marketing/cta-banner.module.css";

/** Blue strip with a headline on the left and actions on the right. */
export function CtaBanner({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  /** Buttons; use `CtaBanner.primary` / `CtaBanner.ghost` class names. */
  children: React.ReactNode;
}) {
  return (
    <section className={styles.banner} aria-label={title}>
      <div>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.body}>{body}</p>
      </div>
      <div className={styles.actions}>{children}</div>
    </section>
  );
}

CtaBanner.primary = `btn btn--sm ${styles.primary}`;
CtaBanner.ghost = `btn btn--sm ${styles.ghost}`;
