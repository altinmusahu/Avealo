"use client";

import { Link } from "@/lib/i18n/navigation";
import { useState } from "react";
import { Check, Send } from "@/components/ui/icons";
import { CONTACT_TOPICS, type ContactTopic } from "@/lib/help";
import { useApi, useNamespace } from "@/lib/i18n/client";
import { rich } from "@/lib/i18n/format";
import styles from "@/styles/contact/contact.module.css";
import { ROUTES } from "@/lib/routes";

type Errors = Record<string, string | undefined>;

export function ContactForm({ name, email, topic: initialTopic = "installing" }: { name?: string; email?: string; topic?: ContactTopic }) {
  const t = useNamespace("contactForm");
  const api = useApi();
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
        <h2 className={styles.cardTitle}>{t.sentTitle}</h2>
        <p className={styles.sentText}>
          {rich(t.sentBody, { strong: (text) => <strong>{text}</strong> }, { email: sentTo })}
        </p>
        <button type="button" className={`btn btn--sm ${styles.again}`} onClick={() => setSentTo(undefined)}>
          {t.again}
        </button>
      </div>
    );
  }

  return (
    <form className={styles.card} onSubmit={onSubmit} noValidate>
      <h2 className={styles.cardTitle}>{t.title}</h2>

      <fieldset className={styles.topics}>
        <legend className={styles.label}>{t.about}</legend>
        <div className={styles.chips}>
          {CONTACT_TOPICS.map((topic) => (
            <label key={topic} className={styles.chip}>
              <input type="radio" name="topic" value={topic} defaultChecked={topic === initialTopic} />
              <span>{t.topics[topic]}</span>
            </label>
          ))}
        </div>
        {errors.topic && <p className={styles.error}>{errors.topic}</p>}
      </fieldset>

      <div className={styles.row}>
        <Field label={t.name} name="name" error={errors.name}>
          <input
            id="contact-name"
            name="name"
            className={styles.input}
            placeholder={t.namePlaceholder}
            autoComplete="name"
            defaultValue={name}
            aria-invalid={errors.name ? true : undefined}
          />
        </Field>
        <Field label={t.email} name="email" error={errors.email}>
          <input
            id="contact-email"
            name="email"
            type="email"
            className={styles.input}
            placeholder={t.emailPlaceholder}
            autoComplete="email"
            defaultValue={email}
            aria-invalid={errors.email ? true : undefined}
          />
        </Field>
      </div>

      <Field label={t.orderNumber} note={t.optional} name="orderNumber" error={errors.orderNumber}>
        <input
          id="contact-orderNumber"
          name="orderNumber"
          className={`${styles.input} ${styles.mono}`}
          placeholder="AV-10482"
          autoComplete="off"
          aria-invalid={errors.orderNumber ? true : undefined}
        />
      </Field>

      <Field label={t.message} name="message" error={errors.message}>
        <textarea
          id="contact-message"
          name="message"
          className={`${styles.input} ${styles.textarea}`}
          placeholder={t.messagePlaceholder}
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
        {pending ? t.sending : t.send}
        {!pending && <Send />}
      </button>

      <p className={styles.legal}>
        {rich(t.legal, { link: (text) => <Link href={ROUTES.privacy}>{text}</Link> })}
      </p>
    </form>
  );
}

function Field({
  label,
  name,
  note,
  error,
  children,
}: {
  label: string;
  name: string;
  /** Beside the label: "(optional)". */
  note?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.field}>
      <label htmlFor={`contact-${name}`} className={styles.label}>
        {label}
        {note && <span> {note}</span>}
      </label>
      {children}
      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}
