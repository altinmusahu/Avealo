import { LEAF, WORD } from "@/lib/brand-logo";
import styles from "@/styles/ui/logo.module.css";

type LogoProps = {
  className?: string;
  href?: string;
  tone?: "dark" | "light";
  /** What the link says to screen readers, in the page's language (ui.logoHome). */
  label?: string;
  /** Play the intro (word wipes in, leaf drops, ring pulses) once on mount. */
  animated?: boolean;
};

export { LEAF } from "@/lib/brand-logo";

export function Logo({ className, href = "#top", tone = "dark", label, animated = false }: LogoProps) {
  return (
    <a
      href={href}
      className={`${styles.logo} ${className ?? ""}`}
      data-tone={tone}
      data-animated={animated || undefined}
      aria-label={label ?? (href === "#top" ? "Avealo — back to top" : "Avealo — home")}
    >
      <svg viewBox="116 114 1258 323" className={styles.mark} aria-hidden="true">
        <path className={styles.word} fill="currentColor" fillRule="evenodd" d={WORD} />
        <circle className={styles.ring} cx="1254" cy="149" r="40" fill="none" strokeWidth="6" />
        <path className={styles.leaf} d={LEAF} />
      </svg>
    </a>
  );
}
