"use client";

import { Lock } from "@/components/ui/icons";
import { useMessages } from "@/lib/i18n/client";
import styles from "@/styles/ui/payment-methods.module.css";

/** Card-sized payment marks (38 × 24), drawn inline so they never load from a third party. */
const MARKS = [
  {
    label: "Visa",
    svg: (
      <svg viewBox="0 0 38 24">
        <rect width="38" height="24" rx="4" fill="#fff" />
        <path
          fill="#1434CB"
          d="M15.6 7.6 12.9 16.4h-2.2L9.3 9.6c-.1-.4-.2-.6-.6-.8-.6-.3-1.5-.6-2.3-.8l.1-.4h3.6c.5 0 .9.3 1 .9l.9 4.7 2.2-5.6h2.2Zm8.6 5.9c0-2.3-3.2-2.4-3.2-3.4 0-.3.3-.7 1-.8.3 0 1.2-.1 2.2.4l.4-1.8c-.5-.2-1.2-.4-2.1-.4-2.2 0-3.8 1.2-3.8 2.9 0 1.3 1.1 2 2 2.4.9.4 1.2.7 1.2 1.1 0 .6-.7.9-1.4.9-1.2 0-1.9-.3-2.4-.6l-.4 1.9c.6.3 1.6.5 2.6.5 2.4 0 3.9-1.2 3.9-3Zm5.9 2.9h1.9l-1.7-8.8h-1.8c-.4 0-.7.2-.9.6l-3.1 8.2h2.2l.4-1.2h2.7l.3 1.2Zm-2.3-3 1.1-3.1.6 3.1h-1.7Zm-8.7-5.8-1.7 8.8h-2.1l1.7-8.8h2.1Z"
        />
      </svg>
    ),
  },
  {
    label: "Mastercard",
    svg: (
      <svg viewBox="0 0 38 24">
        <rect width="38" height="24" rx="4" fill="#fff" />
        <circle cx="15" cy="12" r="6.5" fill="#EB001B" />
        <circle cx="23" cy="12" r="6.5" fill="#F79E1B" />
        <path d="M19 6.9a6.5 6.5 0 0 1 0 10.2 6.5 6.5 0 0 1 0-10.2Z" fill="#FF5F00" />
      </svg>
    ),
  },
  {
    label: "American Express",
    svg: (
      <svg viewBox="0 0 38 24">
        <rect width="38" height="24" rx="4" fill="#1F72CD" />
        <text
          x="19"
          y="15.2"
          fill="#fff"
          fontFamily="Arial, Helvetica, sans-serif"
          fontSize="7.4"
          fontWeight="800"
          letterSpacing=".2"
          textAnchor="middle"
        >
          AMEX
        </text>
      </svg>
    ),
  },
  {
    label: "Apple Pay",
    svg: (
      <svg viewBox="0 0 38 24">
        <rect width="38" height="24" rx="4" fill="#000" />
        <path
          fill="#fff"
          d="M11.9 8.6c-.3.4-.8.7-1.3.6-.1-.5.2-1 .4-1.3.3-.4.8-.6 1.2-.7.1.5-.1 1-.3 1.4Zm.3.7c-.7 0-1.3.4-1.6.4-.3 0-.8-.4-1.4-.4-.7 0-1.4.4-1.7 1.1-.7 1.3-.2 3.2.5 4.2.3.5.7 1 1.2 1 .5 0 .7-.3 1.3-.3.6 0 .8.3 1.3.3.6 0 .9-.5 1.2-1 .4-.6.5-1.1.5-1.1s-1.1-.4-1.1-1.6c0-1 .8-1.5.9-1.6-.5-.7-1.2-.8-1.5-.8Z"
        />
        <text x="15" y="15" fill="#fff" fontFamily="-apple-system, Helvetica, Arial, sans-serif" fontSize="7.6" fontWeight="600">
          Pay
        </text>
      </svg>
    ),
  },
  {
    label: "Google Pay",
    svg: (
      <svg viewBox="0 0 38 24">
        <rect width="38" height="24" rx="4" fill="#fff" />
        <path d="M14.3 12.1c0-.3 0-.6-.1-.9h-4v1.7h2.3a2 2 0 0 1-.9 1.3v1.1h1.4c.8-.8 1.3-1.9 1.3-3.2Z" fill="#4285F4" />
        <path d="M10.2 16.3c1.2 0 2.1-.4 2.8-1l-1.4-1.1c-.4.3-.8.4-1.4.4-1.1 0-2-.7-2.3-1.7H6.5v1.1c.7 1.4 2.1 2.3 3.7 2.3Z" fill="#34A853" />
        <path d="M7.9 12.9a2.5 2.5 0 0 1 0-1.6v-1.1H6.5a4.2 4.2 0 0 0 0 3.8l1.4-1.1Z" fill="#FBBC04" />
        <path d="M10.2 9.6c.6 0 1.2.2 1.6.6l1.2-1.2a4.1 4.1 0 0 0-6.5 1.2l1.4 1.1c.3-1 1.2-1.7 2.3-1.7Z" fill="#EA4335" />
        <text x="16" y="15" fill="#3c4043" fontFamily="Arial, Helvetica, sans-serif" fontSize="7.6" fontWeight="600">
          Pay
        </text>
      </svg>
    ),
  },
];

/** Just the marks named, e.g. ["Visa", "Mastercard"], for a payment option's label. */
export function PaymentMarks({ labels, className = "" }: { labels: string[]; className?: string }) {
  return (
    <ul className={`${styles.marks} ${className}`}>
      {MARKS.filter((mark) => labels.includes(mark.label)).map(({ label, svg }) => (
        <li key={label} title={label}>
          <span className="visually-hidden">{label}</span>
          <span aria-hidden="true">{svg}</span>
        </li>
      ))}
    </ul>
  );
}

/** "Secure payment" line with the accepted cards and wallets. */
export function PaymentMethods({ className = "" }: { className?: string }) {
  const { ui } = useMessages();
  return (
    <div className={`${styles.wrap} ${className}`}>
      <span className={styles.label}>
        <Lock width={13} height={13} /> {ui.securePayment}
      </span>
      <ul className={styles.marks} aria-label={ui.paymentMethods}>
        {MARKS.map(({ label, svg }) => (
          <li key={label} title={label}>
            <span className="visually-hidden">{label}</span>
            <span aria-hidden="true">{svg}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
