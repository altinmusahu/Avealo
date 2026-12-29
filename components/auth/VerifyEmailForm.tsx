"use client";

import { useRouter } from "@/lib/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { useApi, useNamespace } from "@/lib/i18n/client";
import { format } from "@/lib/i18n/format";
import formStyles from "@/styles/auth/auth-form.module.css";
import styles from "@/styles/auth/verify-email.module.css";

const LENGTH = 6;

type Props = {
  email: string;
  /** ISO timestamp; null when a code can be requested right away. */
  resendAvailableAt: string | null;
  /** Already-validated, same-site path to go to once verified. */
  next: string;
};

type Notice = { tone: "error" | "info"; text: string };

export function VerifyEmailForm({ email, resendAvailableAt, next }: Props) {
  const t = useNamespace("auth").verify;
  const api = useApi();
  const router = useRouter();
  const [digits, setDigits] = useState<string[]>(() => Array(LENGTH).fill(""));
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [resendAt, setResendAt] = useState(resendAvailableAt);
  const secondsLeft = useCountdown(resendAt);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const focus = (index: number) => inputs.current[Math.max(0, Math.min(LENGTH - 1, index))]?.focus();

  async function submit(code: string) {
    if (pending) return;
    if (code.length !== LENGTH) {
      setNotice({ tone: "error", text: t.incomplete });
      return;
    }
    setPending(true);
    setNotice(null);
    const result = await api("/auth/verify-email", { body: { code } });
    if (result.ok) {
      router.replace(next);
      router.refresh();
      return;
    }
    setPending(false);
    setNotice({ tone: "error", text: result.error.fieldErrors.code?.[0] ?? result.error.message });
    setDigits(Array(LENGTH).fill(""));
    focus(0);
  }

  /** Writes digits starting at `index` (one typed key, or a whole pasted code). */
  function fill(index: number, value: string) {
    const incoming = value.replace(/\D/g, "").slice(0, LENGTH - index).split("");
    if (incoming.length === 0) return;
    const next = [...digits];
    incoming.forEach((digit, offset) => (next[index + offset] = digit));
    setDigits(next);
    focus(index + incoming.length);
    if (next.every(Boolean)) void submit(next.join(""));
  }

  function onKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !digits[index]) {
      event.preventDefault();
      const next = [...digits];
      next[index - 1] = "";
      setDigits(next);
      focus(index - 1);
    } else if (event.key === "ArrowLeft") {
      focus(index - 1);
    } else if (event.key === "ArrowRight") {
      focus(index + 1);
    }
  }

  async function resend() {
    setNotice(null);
    const result = await api<{ resendAvailableAt: string }>("/auth/verify-email/resend", {
      method: "POST",
    });
    if (result.ok) {
      setResendAt(result.data.resendAvailableAt);
      setNotice({ tone: "info", text: format(t.resent, { email }) });
    } else {
      setNotice({ tone: "error", text: result.error.message });
    }
  }

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        void submit(digits.join(""));
      }}
      noValidate
    >
      <fieldset className={styles.code} disabled={pending} dir="ltr">
        <legend className="visually-hidden">{t.codeLabel}</legend>
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputs.current[index] = el;
            }}
            className={styles.digit}
            value={digit}
            onChange={(e) => {
              const value = e.target.value;
              if (value === "") {
                const next = [...digits];
                next[index] = "";
                setDigits(next);
              } else {
                // The new key replaces whatever was in the box.
                fill(index, value.replace(digit, "") || value);
              }
            }}
            onKeyDown={(e) => onKeyDown(index, e)}
            onPaste={(e) => {
              e.preventDefault();
              fill(index, e.clipboardData.getData("text"));
            }}
            onFocus={(e) => e.target.select()}
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            pattern="[0-9]*"
            maxLength={LENGTH}
            aria-label={format(t.digit, { number: index + 1 })}
            data-filled={digit ? "" : undefined}
            autoFocus={index === 0}
          />
        ))}
      </fieldset>

      {notice && (
        <p
          className={`${formStyles.alert} ${styles.notice}`}
          data-tone={notice.tone}
          role={notice.tone === "error" ? "alert" : "status"}
        >
          {notice.text}
        </p>
      )}

      <button type="submit" className={`btn btn--primary ${formStyles.submit}`} disabled={pending}>
        {pending ? t.pending : t.submit}
      </button>

      <p className={styles.resend}>
        {t.notReceived}
        <br />
        <button type="button" className={styles.resendButton} onClick={resend} disabled={secondsLeft > 0}>
          {t.resend}
        </button>
        {secondsLeft > 0 && (
          <span className={styles.timer} suppressHydrationWarning>
            {" "}
            {format(t.resendIn, { time: `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}` })}
          </span>
        )}
      </p>
    </form>
  );
}

function secondsUntil(target: string | null) {
  return target ? Math.max(0, Math.ceil((Date.parse(target) - Date.now()) / 1000)) : 0;
}

/** Whole seconds until `target`, ticking down to 0. */
function useCountdown(target: string | null) {
  const [seconds, setSeconds] = useState(() => secondsUntil(target));

  useEffect(() => {
    setSeconds(secondsUntil(target));
    if (!target) return;
    const timer = setInterval(() => {
      const left = secondsUntil(target);
      setSeconds(left);
      if (left === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [target]);

  return seconds;
}
