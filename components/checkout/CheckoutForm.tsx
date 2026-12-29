"use client";

import { useEffect, useRef, useState } from "react";
import { CardIntro, loadCardWindow, payInCardWindow } from "@/components/checkout/CardWindow";
import { ArrowRight, Lock, Mail } from "@/components/ui/icons";
import { PaymentMarks, PaymentMethods } from "@/components/ui/PaymentMethods";
import { useMessages, useNamespace } from "@/lib/i18n/client";
import { format, rich } from "@/lib/i18n/format";
import { Link } from "@/lib/i18n/navigation";
import styles from "@/styles/checkout/checkout.module.css";

/**
 * The "Pay" button: creates the order on our server, then hands over to
 * Paysera's hosted payment page. The customer first confirms that their phone
 * can use an eSIM.
 *
 * Once card payments are on (`cardPayments`), the customer picks "Card" or
 * "Other ways to pay". With `cardWindow`, Card opens Paysera's card form in a
 * window over this page (after a short card animation); otherwise it goes
 * straight to the card form on Paysera's page. Card details are only ever
 * typed into Paysera's form, never into ours.
 *
 * Signed-out visitors get a choice first: log in, or buy as a guest with just
 * an email, where the eSIM QR code and invoice are sent.
 */
export function CheckoutForm({
  guest: signedOut,
  loginHref,
  signUpHref,
  planId,
  destination,
  total,
  available,
  cardPayments,
  cardWindow,
  priceMinor,
}: {
  /** Nobody is signed in: ask for an account or a guest email before paying. */
  guest: boolean;
  loginHref: string;
  signUpHref: string;
  planId: string;
  destination: string;
  total: string;
  available: boolean;
  /** Paysera offers card payments: show the Card / Other choice. */
  cardPayments: boolean;
  /** Card opens Paysera's card window on this page instead of leaving for Paysera's site. */
  cardWindow: boolean;
  /** The price shown, so the server can tell the customer if it has changed since. */
  priceMinor: number;
}) {
  const t = useNamespace("payment");
  const { ui } = useMessages();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** A signed-in session can end while the page is open; then this becomes a guest checkout. */
  const [guest, setGuest] = useState(signedOut);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [method, setMethod] = useState<"card" | "other">(cardPayments ? "card" : "other");
  /** The card animation, shown while Paysera's window loads. */
  const [intro, setIntro] = useState(false);

  // Fetch Paysera's window script ahead of time, so the form opens right after the animation.
  useEffect(() => {
    if (cardWindow && method === "card") loadCardWindow().catch(() => undefined);
  }, [cardWindow, method]);

  /** Card animation, then Paysera's window; on success, the order page (which waits for Paysera's confirmation). */
  async function openCardWindow(request: { data: string; sign: string }, successUrl: string) {
    dialog.current?.close();
    setIntro(true);
    const minimum = new Promise((resolve) => setTimeout(resolve, 2100)); // Let the card animation play out.
    try {
      await Promise.all([loadCardWindow(), minimum]);
    } catch {
      setIntro(false);
      setBusy(false);
      setError(t.errors.notLoaded);
      return;
    }
    setIntro(false);
    const result = await payInCardWindow(request);
    if (result.paid) {
      window.location.href = successUrl;
      return;
    }
    setError(t.errors[result.error]);
    setBusy(false);
  }
  const dialog = useRef<HTMLDialogElement>(null);

  const payLabel = format(t.pay, { price: total });

  async function startPayment(guestEmail?: string) {
    setBusy(true);
    setError(null);
    setEmailError(null);
    try {
      const response = await fetch("/api/checkout/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, destination, method, priceMinor, ...(guestEmail && { email: guestEmail }) }),
      });
      const body = await response.json().catch(() => null);
      if (response.status === 401) {
        setGuest(true);
        setBusy(false);
        dialog.current?.showModal();
        return;
      }
      const emailProblem = body?.error?.details?.fieldErrors?.email?.[0];
      if (emailProblem) {
        setEmailError(emailProblem);
        setBusy(false);
        return;
      }
      if (response.ok && body?.data?.window && body.data.successUrl) {
        await openCardWindow(body.data.window, body.data.successUrl);
        return;
      }
      if (!response.ok || !body?.data?.url) throw new Error(body?.error?.message ?? t.errors.startFailed);
      window.location.href = body.data.url;
    } catch (err) {
      const message = err instanceof TypeError ? ui.networkError : (err as Error).message; // fetch() throws a TypeError when offline.
      if (dialog.current?.open) setEmailError(message);
      else setError(message);
      setBusy(false);
    }
  }

  const pay = (event: React.FormEvent) => {
    event.preventDefault();
    if (guest) {
      dialog.current?.showModal();
      return;
    }
    void startPayment();
  };

  const continueAsGuest = (event: React.FormEvent) => {
    event.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setEmailError(t.emailInvalid);
      return;
    }
    void startPayment(value);
  };

  return (
    <>
      <form onSubmit={pay} className={styles.form}>
        <div className={styles.terms}>
          <label>
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} required />
            {t.accept}
          </label>
        </div>

        {cardPayments && (
          <fieldset className={styles.payWith}>
            <legend>{t.payWith}</legend>
            <label className={styles.payOption}>
              <input type="radio" name="method" value="card" checked={method === "card"} onChange={() => setMethod("card")} />
              <span className={styles.payOptionText}>
                <strong>{t.card}</strong>
                <small>
                  {cardWindow ? t.cardWindowHint : t.cardHint}
                </small>
              </span>
              <PaymentMarks labels={["Visa", "Mastercard"]} />
            </label>
            <label className={styles.payOption}>
              <input type="radio" name="method" value="other" checked={method === "other"} onChange={() => setMethod("other")} />
              <span className={styles.payOptionText}>
                <strong>{t.other}</strong>
                <small>{t.otherHint}</small>
              </span>
              <PaymentMarks labels={["Apple Pay", "Google Pay"]} />
            </label>
          </fieldset>
        )}

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <button type="submit" className={styles.pay} disabled={!available || busy || !accepted}>
          <Lock width={18} height={18} />
          {busy ? t.opening : payLabel}
          {!busy && <ArrowRight />}
        </button>
        {!available && (
          <p className={styles.error} role="status">
            {t.notAvailable}
          </p>
        )}
        <p className={styles.secure}>{t.secure}</p>
        <PaymentMethods className={styles.methods} />
      </form>

      {intro && <CardIntro total={total} />}

      {/* Outside the form above: a form can't contain another form. */}
      <dialog ref={dialog} className={styles.dialog} aria-labelledby="checkout-who-title"
        onClose={() => { if (!busy) setEmailError(null); }}>
        <button type="button" className={styles.dialogClose} aria-label={ui.close} onClick={() => dialog.current?.close()}>
          ×
        </button>
        <h2 id="checkout-who-title" className={styles.dialogTitle}>{t.whoTitle}</h2>

        <section className={styles.option} aria-labelledby="checkout-account-title">
          <h3 id="checkout-account-title">{t.accountTitle}</h3>
          <p>{t.accountBody}</p>
          <Link href={loginHref} className={`btn btn--soft ${styles.optionButton}`}>
            {t.logIn}
          </Link>
          <p className={styles.optionNote}>
            {rich(t.newHere, { link: (text) => <Link href={signUpHref}>{text}</Link> })}
          </p>
        </section>

        <p className={styles.or}><span>{t.or}</span></p>

        <form className={styles.option} onSubmit={continueAsGuest} noValidate aria-labelledby="checkout-guest-title">
          <h3 id="checkout-guest-title">{t.guestTitle}</h3>
          <p>{t.guestBody}</p>
          <label className={styles.emailField}>
            <span>{t.email}</span>
            <span className={styles.emailInput}>
              <Mail width={18} height={18} aria-hidden="true" />
              <input type="email" name="email" autoComplete="email" inputMode="email" placeholder={t.emailPlaceholder}
                maxLength={254} value={email} disabled={busy} aria-invalid={emailError ? true : undefined}
                aria-describedby={emailError ? "guest-email-error" : "guest-email-hint"}
                onChange={(e) => { setEmail(e.target.value); setEmailError(null); }} />
            </span>
          </label>
          {emailError ? (
            <p id="guest-email-error" className={styles.error} role="alert">{emailError}</p>
          ) : (
            <p id="guest-email-hint" className={styles.optionNote}>{t.emailHint}</p>
          )}
          <button type="submit" className={styles.pay} disabled={busy}>
            {busy ? t.opening : <>{t.continue} <ArrowRight /></>}
          </button>
        </form>
      </dialog>
    </>
  );
}
