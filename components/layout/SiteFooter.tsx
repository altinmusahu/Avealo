import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { Facebook, Instagram, TikTok } from "@/components/ui/icons";
import { footerColumns } from "@/lib/content";
import styles from "@/styles/layout/site-footer.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.top}>
          <div className={styles.brand}>
            <Logo href="/" tone="light" />
            <p>Travel eSIMs for 190+ countries. Made in Switzerland for wherever you go.</p>
            <ul className={styles.social} aria-label="Avealo on social media">
              <li>
                <span aria-label="Instagram">
                  <Instagram />
                </span>
              </li>
              <li>
                <span aria-label="Facebook">
                  <Facebook />
                </span>
              </li>
              <li>
                <span aria-label="TikTok">
                  <TikTok />
                </span>
              </li>
            </ul>
          </div>
          {footerColumns.map((column) => (
            <nav key={column.title} aria-label={column.title} className={styles.column}>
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
        </div>
        <div className={styles.bottom}>
          <p>
            © {new Date().getFullYear()} Avealo. All rights reserved. ·{" "}
            <Link href="/image-credits/">Image credits</Link>
          </p>
          <p>Prices in CHF, incl. VAT</p>
        </div>
      </div>
    </footer>
  );
}
