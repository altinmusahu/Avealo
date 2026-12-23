/**
 * Cookie consent, kept in a first-party cookie the browser reads (no server
 * round-trip). "granted" turns on Google Tag Manager and Analytics; "denied" keeps only the
 * strictly necessary cookies (session, language, this choice).
 */
export type Consent = "granted" | "denied";

export const CONSENT_COOKIE = "avealo_consent";
/** Six months, then the banner asks again. */
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 182;

/** Fired on window to reopen the banner from "Cookie settings" links. */
export const OPEN_COOKIE_SETTINGS = "avealo:cookie-settings";

/** Google Analytics 4 property; analytics stays off until it's set. */
export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? "";
/** Only a real-looking ID is ever placed in the page's script. */
export const gaEnabled = /^G-[A-Z0-9]{4,20}$/.test(GA_MEASUREMENT_ID);

/** Google Tag Manager container. Public by nature: it's visible in the page of every visitor who accepts. */
export const GTM_CONTAINER_ID = "GTM-K6CJQMRL";

export function readConsent(): Consent | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=(granted|denied)(?:;|$)`));
  return match ? (match[1] as Consent) : null;
}

export function saveConsent(consent: Consent) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${consent}; Path=/; Max-Age=${CONSENT_MAX_AGE}; SameSite=Lax${secure}`;
}

export function openCookieSettings() {
  window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS));
}

/** Removes Google Analytics' own cookies (_ga, _ga_<id>) after consent is withdrawn. */
export function clearAnalyticsCookies() {
  const names = document.cookie.split("; ").map((pair) => pair.split("=")[0]).filter((name) => /^_ga(_|$)/.test(name));
  // GA sets them on the top-level domain (".avealo.com"), so clear both that and the current host.
  const host = location.hostname;
  const domains = ["", host, `.${host.split(".").slice(-2).join(".")}`];
  for (const name of names) {
    for (const domain of domains) {
      document.cookie = `${name}=; Path=/; Max-Age=0${domain ? `; Domain=${domain}` : ""}`;
    }
  }
}
