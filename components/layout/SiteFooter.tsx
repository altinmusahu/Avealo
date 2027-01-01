import { CookieSettingsButton } from "@/components/consent/CookieConsent";
import { Price } from "@/components/currency/Currency";
import { popularPlans } from "@/components/marketing/PopularPlans";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { Logo } from "@/components/ui/Logo";
import { ArrowRight } from "@/components/ui/icons";
import { usdMinor } from "@/lib/catalogue";
import { footerColumns } from "@/lib/content";
import { format } from "@/lib/i18n/format";
import { Link } from "@/lib/i18n/navigation";
import { getMessages, getUnits, localizeHref } from "@/lib/i18n/server";
import { esimPath, ROUTES } from "@/lib/routes";
import { getPlans } from "@/server/modules/catalogue/catalogue";
import { getPageCatalogue } from "@/server/modules/catalogue/localized";
import styles from "@/styles/layout/site-footer.module.css";

export async function SiteFooter() {
  const [{ footer: t, ui }, u, { entries }] = await Promise.all([getMessages(), getUnits(), getPageCatalogue()]);
  // The homepage's featured plans, at live prices. Left out when they can't be loaded.
  const plans = (await popularPlans(entries, getPlans)).flatMap(({ entry, plan }) => (plan ? [{ entry, plan }] : []));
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
        {plans.length > 0 && (
          <nav aria-label={t.popularPlans} className={styles.plans}>
            <h2>{t.popularPlans}</h2>
            <ul>
              {plans.map(({ entry, plan }) => (
                <li key={entry.slug}>
                  <Link href={`${esimPath(entry.slug)}?plan=${plan.id}`}>
                    <DestinationFlag entry={entry} size={26} className={styles.flag} />
                    <strong>{entry.name}</strong>
                    <small>{u.plan(plan)}</small>
                    <span className={styles.price}>
                      <Price usdMinor={usdMinor(plan.price)} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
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
