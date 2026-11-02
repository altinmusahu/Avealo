import styles from "./Logo.module.css";

type LogoProps = {
  className?: string;
};

export function Logo({ className }: LogoProps) {
  return (
    <a
      href="#top"
      className={`${styles.logo} ${className ?? ""}`}
      aria-label="Route66 eSIM — back to top"
    >
      <span className={styles.word}>Route</span>
      <span className={styles.mark} aria-hidden="true">
        66
      </span>
      <span className={styles.suffix}>eSIM</span>
    </a>
  );
}
