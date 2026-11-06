import Image from "next/image";
import styles from "@/styles/ui/logo.module.css";
type LogoProps = { className?: string; href?: string; tone?: "dark" | "light" };
export function Logo({ className, href = "#top", tone = "dark" }: LogoProps) {
  return (
    <a
      href={href}
      className={`${styles.logo} ${className ?? ""}`}
      data-tone={tone}
      aria-label={href === "#top" ? "Avealo — back to top" : "Avealo — home"}
    >
      <Image
        src="/brand/avealo-logo.png"
        alt="Avealo"
        width={2172}
        height={724}
        className={styles.mark}
        priority
      />
    </a>
  );
}
