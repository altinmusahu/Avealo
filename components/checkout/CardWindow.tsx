"use client";

import styles from "@/styles/checkout/card-window.module.css";

/*
 * Paysera's Payment Window: their card form (cardholder name, number, expiry,
 * CVC, 3-D Secure) opens in a window over our checkout page. The card details
 * are typed into Paysera's frame and go straight to Paysera, never to us.
 */

const SCRIPT_SRC = "https://bank.paysera.com/assets/js/paysera-checkout/app.min.js";

type PayseraCheckoutLib = {
  App: new () => {
    on(event: string, handler: (message?: { code?: string; message?: string }) => void): void;
    pay(request: { data: string; sign: string }): void;
  };
  AppEvent: { SUCCESS: string; ERROR: string };
  ErrorCode: Record<string, string>;
};

declare global {
  interface Window {
    PayseraCheckout?: PayseraCheckoutLib;
  }
}

let loading: Promise<PayseraCheckoutLib> | null = null;

/** Loads Paysera's script once; safe to call early (e.g. when "Card" is picked) to save time later. */
export function loadCardWindow(): Promise<PayseraCheckoutLib> {
  if (window.PayseraCheckout) return Promise.resolve(window.PayseraCheckout);
  loading ??= new Promise<PayseraCheckoutLib>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => (window.PayseraCheckout ? resolve(window.PayseraCheckout) : reject(new Error("Paysera didn’t load")));
    script.onerror = () => reject(new Error("Paysera didn’t load"));
    document.head.append(script);
  }).catch((error) => {
    loading = null; // Let the next attempt try again.
    throw error;
  });
  return loading;
}

export type CardWindowResult = { paid: true } | { paid: false; message: string };

/** Opens the card window and waits until the customer pays or closes it. */
export async function payInCardWindow(request: { data: string; sign: string }): Promise<CardWindowResult> {
  const lib = await loadCardWindow();
  return new Promise((resolve) => {
    const app = new lib.App();
    app.on(lib.AppEvent.SUCCESS, () => resolve({ paid: true }));
    app.on(lib.AppEvent.ERROR, (error) => resolve({ paid: false, message: errorMessage(lib, error?.code) }));
    app.pay(request);
  });
}

function errorMessage(lib: PayseraCheckoutLib, code: string | undefined) {
  const codes = lib.ErrorCode ?? {};
  if (code === codes.USER_CLOSED) return "Payment cancelled. You haven’t been charged.";
  if (code === codes.CARD_AUTHORIZATION_FAILED) return "Your card was declined. Please check the details or try another card.";
  if (code === codes.CARD_SIGNATURE_FAILED) return "Your bank’s security check (3-D Secure) didn’t go through. Please try again.";
  return "The card payment couldn’t be completed. You haven’t been charged. Please try again.";
}

/**
 * The moment between "Pay" and Paysera's window: a card sketch fills itself in
 * (holder, number, expiry, then flips to the CVC) while the secure form loads.
 * Purely decorative: no real card data is ever shown or typed here.
 */
export function CardIntro({ total }: { total: string }) {
  return (
    <div className={styles.overlay} role="status" aria-live="polite">
      <div className={styles.stage}>
        <div className={styles.card} aria-hidden="true">
          <div className={styles.front}>
            <div className={styles.topRow}>
              <span className={styles.chip} />
              <span className={styles.brand}>
                <i />
                <i />
              </span>
            </div>
            <p className={styles.number}>
              <span>••••</span>
              <span>••••</span>
              <span>••••</span>
              <span>••••</span>
            </p>
            <div className={styles.bottomRow}>
              <span className={styles.field}>
                <small>Card holder</small>
                <b className={styles.typing}>YOUR NAME</b>
              </span>
              <span className={styles.field}>
                <small>Expires</small>
                <b className={styles.typingLate}>MM/YY</b>
              </span>
            </div>
          </div>
          <div className={styles.back}>
            <span className={styles.stripe} />
            <span className={styles.cvc}>
              <small>CVC</small>
              <b>•••</b>
            </span>
          </div>
        </div>
        <p className={styles.caption}>
          Opening Paysera’s secure card form for <strong>{total}</strong>…
        </p>
        <p className={styles.small}>Your card details go straight to Paysera. Avealo never sees or stores them.</p>
      </div>
    </div>
  );
}
