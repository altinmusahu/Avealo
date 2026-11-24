"use client";

import { useState } from "react";
import { ArrowRight, Lock } from "@/components/ui/icons";
import { PaymentMethods } from "@/components/ui/PaymentMethods";
import styles from "@/styles/checkout/checkout.module.css";

/**
 * The "Pay" button: creates the order on our server, then hands over to
 * Stripe's hosted payment page. `terms` is set for plans with a phone number,
 * which the customer must accept first.
 */
export function CheckoutForm({
  planId,
  destination,
  total,
  available,
  testOrder,
  terms,
}: {
  planId: string;
  destination: string;
  total: string;
  available: boolean;
  /** Test checkout: the order goes to the MegaEsim sandbox without any payment. */
  testOrder: boolean;
  terms: string[] | null;
}) {
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pay = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/checkout/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, destination, acceptTerms: accepted }),
      });
      const body = await response.json().catch(() => null);
      if (response.status === 401) {
        window.location.href = `/login/?next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
        return;
      }
      if (!response.ok || !body?.data?.url) throw new Error(body?.error?.message ?? "Checkout couldn’t start. Please try again.");
      window.location.href = body.data.url;
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={pay} className={styles.form}>
      {terms && (
        <div className={styles.terms}>
          <p>This plan comes with a phone number. Please read its terms:</p>
          <ul>
            {terms.map((term) => (
              <li key={term}>{term}</li>
            ))}
          </ul>
          <label>
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} required />
            I’ve read and accept these terms, including that this plan can’t be refunded.
          </label>
        </div>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <button type="submit" className={styles.pay} disabled={!available || busy || (terms !== null && !accepted)}>
        <Lock width={18} height={18} />
        {busy ? (testOrder ? "Placing test order…" : "Opening secure payment…") : testOrder ? "Place test order" : `Pay ${total}`}
        {!busy && <ArrowRight />}
      </button>
      {!available && (
        <p className={styles.error} role="status">
          Online payment isn’t switched on yet. Please check back soon.
        </p>
      )}
      {testOrder ? (
        <p className={styles.secure}>No payment in test mode. The eSIM comes from the MegaEsim sandbox.</p>
      ) : (
        <>
          <p className={styles.secure}>Secure payment by Stripe. We never see your card details.</p>
          <PaymentMethods className={styles.methods} />
        </>
      )}
    </form>
  );
}
