import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { ArrowRight } from "@/components/ui/icons";
import { footerColumns } from "@/lib/content";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/layout/site-footer.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.top}>
          <div className={styles.brand}>
            <Logo href={ROUTES.home} tone="light" />
            <p className={styles.tagline}>The world is big. Your SIM can stay put.</p>
            <p>Travel eSIMs for countries and regions around the world. Pick your destination, find your data, and get back to planning the fun stuff.</p>
            <Link href={ROUTES.destinations} className={`btn btn--sm ${styles.cta}`}>
              Explore destinations <ArrowRight />
            </Link>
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
