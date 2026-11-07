"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { api, type ApiError } from "@/lib/api";
import styles from "@/styles/admin/ui.module.css";

type Method = "POST" | "PATCH" | "DELETE";

/**
 * Calls an /api/admin endpoint, toasts the outcome and refreshes the server
 * components so tables and badges show the new state.
 */
export function useAdminAction() {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);

  async function run<T>(
    path: string,
    { method = "POST", body, success }: { method?: Method; body?: unknown; success?: string | ((data: T) => string) } = {},
  ): Promise<{ ok: true; data: T } | { ok: false; error: ApiError }> {
    setPending(true);
    const result = await api<T>(path, { method, body: body ?? (method === "DELETE" ? undefined : {}) });
    setPending(false);
    if (!result.ok) {
      toast(result.error.message, "error");
      // A lapsed session: refreshing lets the page guard send us to the login.
      if (result.error.code === "UNAUTHORIZED" || result.error.code === "FORBIDDEN") router.refresh();
      return result;
    }
    if (success) toast(typeof success === "function" ? success(result.data) : success);
    router.refresh();
    return result;
  }

  return { run, pending };
}

/** A modal built on <dialog>: focus trap, Escape and backdrop click for free. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      style={wide ? { width: "min(620px, calc(100vw - 32px))" } : undefined}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      aria-label={title}
    >
      {open && (
        <div className={styles.dialogBody}>
          <h2 className={styles.dialogTitle}>{title}</h2>
          {children}
        </div>
      )}
    </dialog>
  );
}

type ActionButtonProps = {
  /** Path under /api, e.g. "/admin/orders/abc/retry". */
  endpoint: string;
  method?: Method;
  body?: unknown;
  children: React.ReactNode;
  success?: string;
  /** Ask before running: a title and an explanation of the consequences. */
  confirm?: { title: string; text: string; action: string };
  variant?: "primary" | "danger" | "default" | "link";
  size?: "small";
  block?: boolean;
  className?: string;
  /** Navigate here after success (e.g. close a detail panel). */
  then?: string;
};

export function ActionButton({
  endpoint,
  method,
  body,
  children,
  success,
  confirm,
  variant = "default",
  size,
  block,
  className,
  then,
}: ActionButtonProps) {
  const { run, pending } = useAdminAction();
  const router = useRouter();
  const [asking, setAsking] = useState(false);

  const classes = [
    variant === "link" ? styles.linkBtn : styles.btn,
    variant === "primary" && styles.primary,
    variant === "danger" && styles.danger,
    size === "small" && styles.small,
    block && styles.block,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  async function execute() {
    const result = await run(endpoint, { method, body, success });
    setAsking(false);
    if (result.ok && then) router.replace(then);
  }

  return (
    <>
      <button
        type="button"
        className={classes}
        disabled={pending}
        onClick={() => (confirm ? setAsking(true) : execute())}
      >
        {pending && !confirm ? "Working…" : children}
      </button>
      {confirm && (
        <Dialog open={asking} onClose={() => setAsking(false)} title={confirm.title}>
          <p className={styles.dialogText}>{confirm.text}</p>
          <div className={styles.dialogActions}>
            <button type="button" className={styles.btn} onClick={() => setAsking(false)}>
              Keep it
            </button>
            <button
              type="button"
              className={`${styles.btn} ${variant === "danger" ? styles.danger : styles.primary}`}
              onClick={execute}
              disabled={pending}
            >
              {pending ? "Working…" : confirm.action}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

/** A filter <select> inside a GET form that submits as soon as it changes. */
export function AutoSubmitSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={styles.select}
      onChange={(event) => event.currentTarget.form?.requestSubmit()}
    />
  );
}

/** On/off switch that PATCHes one boolean field. */
export function ToggleField({
  endpoint,
  field,
  checked,
  label,
}: {
  endpoint: string;
  field: string;
  checked: boolean;
  label: string;
}) {
  const { run, pending } = useAdminAction();
  const [value, setValue] = useState(checked);
  useEffect(() => setValue(checked), [checked]);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={label}
      className={`${styles.toggle} ${styles.above}`}
      disabled={pending}
      onClick={async () => {
        setValue(!value);
        const result = await run(endpoint, { method: "PATCH", body: { [field]: !value } });
        if (!result.ok) setValue(value);
      }}
    />
  );
}

/** Field-level error helper for forms that post through `api()`. */
export function firstError(error: ApiError | null, field: string) {
  return error?.fieldErrors[field]?.[0];
}
