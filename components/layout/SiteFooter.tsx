import { Logo } from "@/components/ui/Logo";
import { footerLinks } from "@/lib/content";
import styles from "@/styles/layout/site-footer.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <Logo />
        <ul className={styles.links}>
          {footerLinks.map((link) => (
            <li key={link.href}>
              <a href={link.href}>{link.label}</a>
            </li>
          ))}
        </ul>
        <p className={styles.copy}>© {new Date().getFullYear()} Avealo</p>
      </div>
    </footer>
  );
}
