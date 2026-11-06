import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { navLinks, footerColumns } from "@/lib/content";
import styles from "@/styles/layout/site-footer.module.css";
export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.top}>
          <Logo href="/" />
          <nav aria-label="Footer">
            <ul>
              {navLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <Link className={styles.contact} href="/contact/">
            Let’s talk <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className={styles.bottom}>
          <p>
            © {new Date().getFullYear()} Avealo. Made for wherever you go.{" "}
            <Link href="/image-credits/">Image credits</Link>
          </p>
          <nav aria-label="More information">
            <ul>
              {footerColumns
                .flatMap<{ href: string; label: string }>(
                  (column) => column.links,
                )
                .filter((link) => link.href !== "/esim/")
                .map((link) => (
                  <li key={link.href}>
                    <Link href={link.href}>{link.label}</Link>
                  </li>
                ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
