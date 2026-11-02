import styles from "./Logo.module.css";

type LogoProps = {
  className?: string;
  /** Defaults to the landing page's top anchor. */
  href?: string;
};

export function Logo({ className, href = "#top" }: LogoProps) {
  const label = href === "#top" ? "Route66 eSIM — back to top" : "Route66 eSIM — home";
  return (
    <a href={href} className={`${styles.logo} ${className ?? ""}`} aria-label={label}>
      <span className={styles.word}>Route</span>
      <span className={styles.mark} aria-hidden="true">
        66
      </span>
      <span className={styles.suffix}>eSIM</span>
    </a>
  );
}
