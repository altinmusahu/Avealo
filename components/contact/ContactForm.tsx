"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Send } from "@/components/ui/icons";
import { api } from "@/lib/api";
import styles from "@/styles/contact/contact.module.css";
import { ROUTES } from "@/lib/routes";

/* Mirrors SUPPORT_TOPIC_LABELS on the server; the API validates the value. */
const TOPICS = [
  { value: "before-buying", label: "Before buying" },
  { value: "installing", label: "Installing" },
  { value: "no-connection", label: "No connection" },
  { value: "billing", label: "Billing & refunds" },
  { value: "other", label: "Something else" },
];

type Errors = Record<string, string | undefined>;

export function ContactForm({ name, email }: { name?: string; email?: string }) {
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [notice, setNotice] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setErrors({});
    setNotice(undefined);

    const result = await api("/contact", {
      body: {
        topic: form.get("topic") ?? undefined,
        name: form.get("name"),
        email: form.get("email"),
        orderNumber: form.get("orderNumber"),
        message: form.get("message"),
      },
    });
    setPending(false);

    if (result.ok) {
      setSentTo(String(form.get("email")));
      return;
    }
    const fieldErrors = Object.fromEntries(
      Object.entries(result.error.fieldErrors).map(([field, messages]) => [field, messages?.[0]]),
    );
    setErrors(fieldErrors);
    if (result.error.code !== "VALIDATION_ERROR") setNotice(result.error.message);
  }

  if (sentTo) {
    return (
      <div className={styles.card} role="status">
        <span className={styles.sentIcon} aria-hidden="true">
          <Check />
        </span>
        <h2 className={styles.cardTitle}>Message sent</h2>
        <p className={styles.sentText}>
          Thanks — we’ll reply to <strong>{sentTo}</strong> within 2-3 hours.
        </p>
        <button type="button" className={`btn btn--sm ${styles.again}`} onClick={() => setSentTo(undefined)}>
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form className={styles.card} onSubmit={onSubmit} noValidate>
      <h2 className={styles.cardTitle}>Send us a message</h2>

      <fieldset className={styles.topics}>
        <legend className={styles.label}>What’s it about?</legend>
        <div className={styles.chips}>
          {TOPICS.map((topic) => (
            <label key={topic.value} className={styles.chip}>
              <input type="radio" name="topic" value={topic.value} defaultChecked={topic.value === "installing"} />
              <span>{topic.label}</span>
            </label>
          ))}
        </div>
        {errors.topic && <p className={styles.error}>{errors.topic}</p>}
      </fieldset>

      <div className={styles.row}>
        <Field label="Name" name="name" error={errors.name}>
          <input
            id="contact-name"
            name="name"
            className={styles.input}
            placeholder="Your name"
            autoComplete="name"
            defaultValue={name}
            aria-invalid={errors.name ? true : undefined}
          />
        </Field>
        <Field label="Email" name="email" error={errors.email}>
          <input
            id="contact-email"
            name="email"
            type="email"
            className={styles.input}
            placeholder="you@example.com"
            autoComplete="email"
            defaultValue={email}
            aria-invalid={errors.email ? true : undefined}
          />
        </Field>
      </div>

      <Field label="Order number" optional name="orderNumber" error={errors.orderNumber}>
        <input
          id="contact-orderNumber"
          name="orderNumber"
          className={`${styles.input} ${styles.mono}`}
          placeholder="AV-10482"
          autoComplete="off"
          aria-invalid={errors.orderNumber ? true : undefined}
        />
      </Field>

      <Field label="Message" name="message" error={errors.message}>
        <textarea
          id="contact-message"
          name="message"
          className={`${styles.input} ${styles.textarea}`}
          placeholder="Tell us what’s going on, and where you’re travelling"
          rows={4}
          maxLength={5000}
          aria-invalid={errors.message ? true : undefined}
        />
      </Field>

      {notice && (
        <p className={styles.notice} role="alert">
          {notice}
        </p>
      )}

      <button type="submit" className={`btn btn--primary ${styles.submit}`} disabled={pending}>
        {pending ? "Sending…" : "Send message"}
        {!pending && <Send />}
      </button>

      <p className={styles.legal}>
        By sending, you agree we use your details to answer your request, as described in our{" "}
        <Link href={ROUTES.privacy}>Privacy policy</Link>.
      </p>
    </form>
  );
}

function Field({
  label,
  name,
  optional,
  error,
  children,
}: {
  label: string;
  name: string;
  optional?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.field}>
      <label htmlFor={`contact-${name}`} className={styles.label}>
        {label}
        {optional && <span> (optional)</span>}
      </label>
      {children}
      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}
