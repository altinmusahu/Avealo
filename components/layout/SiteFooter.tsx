import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { footerColumns } from "@/lib/content";
import styles from "@/styles/layout/site-footer.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.brand}>
          <Logo href="/" />
          <p>Travel eSIMs, installed before take-off.</p>
        </div>

        {footerColumns.map((column) => (
          <nav key={column.title} className={styles.column} aria-label={column.title}>
            <h2>{column.title}</h2>
            <ul>
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <p className={styles.copy}>© {new Date().getFullYear()} Avealo. All rights reserved.</p>
      </div>
    </footer>
  );
}
