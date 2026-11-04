import Image from "next/image";
import styles from "@/styles/ui/logo.module.css";

type LogoProps = {
  className?: string;
  /** Defaults to the landing page's top anchor. */
  href?: string;
  /** "light" for blue or dark backgrounds. */
  tone?: "dark" | "light";
};

export function Logo({ className, href = "#top", tone = "dark" }: LogoProps) {
  const label = href === "#top" ? "Avealo — back to top" : "Avealo — home";
  return (
    <a href={href} className={`${styles.logo} ${className ?? ""}`} data-tone={tone} aria-label={label}>
      <Image src="/brand/avealo-mark.png" alt="" width={34} height={26} className={styles.mark} priority />
      <span className={styles.word}>Avealo</span>
    </a>
  );
}
