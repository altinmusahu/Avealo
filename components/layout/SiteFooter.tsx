import { CookieSettingsButton } from "@/components/consent/CookieConsent";
import { Logo } from "@/components/ui/Logo";
import { ArrowRight } from "@/components/ui/icons";
import { footerColumns } from "@/lib/content";
import { format } from "@/lib/i18n/format";
import { Link } from "@/lib/i18n/navigation";
import { getMessages, localizeHref } from "@/lib/i18n/server";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/layout/site-footer.module.css";

export async function SiteFooter() {
  const { footer: t, ui } = await getMessages();
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.top}>
          <div className={styles.brand}>
            <Logo href={await localizeHref(ROUTES.home)} label={ui.logoHome} tone="light" />
            <p className={styles.tagline}>{t.tagline}</p>
            <p>{t.blurb}</p>
            <Link href={ROUTES.destinations} className={`btn btn--sm ${styles.cta}`}>
              {t.cta} <ArrowRight />
            </Link>
          </div>
          {footerColumns.map((column) => {
            const labels = t.columns[column.key];
            return (
              <nav key={column.key} aria-label={labels.title} className={styles.column}>
                <h2>{labels.title}</h2>
                <ul>
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href}>{(labels.links as Record<string, string>)[link.key]}</Link>
                    </li>
                  ))}
                </ul>
              </nav>
            );
          })}
        </div>
        <div className={styles.bottom}>
          <p>
            {format(t.copyright, { year: new Date().getFullYear() })} ·{" "}
            <Link href="/image-credits/">{t.imageCredits}</Link> · <CookieSettingsButton />
          </p>
        </div>
      </div>
    </footer>
  );
}
