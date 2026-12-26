"use client";

import Script from "next/script";
import { useEffect, useState } from "react";
import { useMessages } from "@/lib/i18n/client";
import { usePathname } from "next/navigation";
import { Link } from "@/lib/i18n/navigation";
import { unlocalizedPath } from "@/lib/i18n/paths";
import {
  clearAnalyticsCookies,
  type Consent,
  GA_MEASUREMENT_ID,
  gaEnabled,
  GTM_CONTAINER_ID,
  OPEN_COOKIE_SETTINGS,
  openCookieSettings,
  readConsent,
  saveConsent,
} from "@/lib/consent";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/ui/cookie-consent.module.css";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/** Google's cookies last 13 months at most, the longest consent-based analytics period EU regulators accept. */
const GA_COOKIE_SECONDS = 60 * 60 * 24 * 395;

/**
 * Pages that show an eSIM's activation code. Analytics scripts can read
 * everything on a page, so they never run on these.
 */
const PRIVATE_PATHS = ["/checkout/success", "/account"];
const isPrivate = (path: string) => PRIVATE_PATHS.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

/**
 * The cookie banner, on every page until the visitor chooses, and again from
 * any "Cookie settings" link. Google Tag Manager and Analytics only load after "Accept".
 */
export function CookieConsent() {
  const { cookies: t } = useMessages();
  /** undefined until the cookie is read in the browser, so server and first client render match. */
  const [consent, setConsent] = useState<Consent | null>();
  const [open, setOpen] = useState(false);
  const privatePage = isPrivate(unlocalizedPath(usePathname()));

  useEffect(() => {
    // Moving here from a page where the tags already ran keeps them alive; a fresh load drops them.
    if (privatePage && window.gtag) window.location.reload();
  }, [privatePage]);

  useEffect(() => {
    const stored = readConsent();
    // Reading the cookie must wait for the browser, so this runs once after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConsent(stored);
    if (!stored) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_COOKIE_SETTINGS, reopen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS, reopen);
  }, []);

  function choose(next: Consent) {
    saveConsent(next);
    setConsent(next);
    setOpen(false);
    // Already loaded this visit: tell it the new choice instead of reloading the page.
    window.gtag?.("consent", "update", { analytics_storage: next });
    if (next === "denied") clearAnalyticsCookies();
  }

  return (
    <>
      {consent === "granted" && !privatePage && <GoogleTags />}
      {open && (
        <section className={styles.banner} role="region" aria-labelledby="cookie-consent-title">
          <h2 id="cookie-consent-title" className={styles.title}>{t.title}</h2>
          <p className={styles.body}>
            {t.body}{" "}
            <Link href={`${ROUTES.privacy}#cookies`} className={styles.link}>{t.policy}</Link>
          </p>
          {consent && <p className={styles.current}>{t.current[consent]}</p>}
          <div className={styles.actions}>
            <button type="button" className={`btn btn--sm btn--soft ${styles.button}`} onClick={() => choose("denied")}>
              {t.reject}
            </button>
            <button type="button" className={`btn btn--sm btn--primary ${styles.button}`} onClick={() => choose("granted")}>
              {t.accept}
            </button>
          </div>
        </section>
      )}
    </>
  );
}

/**
 * Google's tags, mounted only with consent. The consent defaults go into the
 * shared dataLayer first, so tags inside the Tag Manager container see them
 * too: analytics allowed, ads features off.
 */
function GoogleTags() {
  return (
    <>
      <Script id="google-consent" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
window.gtag = function(){dataLayer.push(arguments);};
gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });`}
      </Script>
      <Script id="google-tag-manager" src={`https://www.googletagmanager.com/gtm.js?id=${GTM_CONTAINER_ID}`} strategy="afterInteractive" />
      {gaEnabled && <GoogleAnalytics />}
    </>
  );
}

/**
 * Google Analytics 4, loaded directly rather than through Tag Manager when
 * NEXT_PUBLIC_GA_MEASUREMENT_ID is set. No Google signals or ad
 * personalisation; page views on client-side navigation come from GA4's
 * enhanced measurement of history changes.
 */
function GoogleAnalytics() {
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`} strategy="afterInteractive" />
      <Script id="google-analytics" strategy="afterInteractive">
        {`gtag('js', new Date());
gtag('config', '${GA_MEASUREMENT_ID}', { cookie_expires: ${GA_COOKIE_SECONDS}, allow_google_signals: false, allow_ad_personalization_signals: false });`}
      </Script>
    </>
  );
}

/** "Cookie settings" link for the footer and the privacy policy: reopens the banner. */
export function CookieSettingsButton({ className }: { className?: string }) {
  const { cookies: t } = useMessages();
  return (
    <button type="button" className={`${styles.settingsButton} ${className ?? ""}`}
      onClick={openCookieSettings}>
      {t.settings}
    </button>
  );
}
