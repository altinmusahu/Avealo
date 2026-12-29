"use client";

import { useToast } from "@/components/ui/Toast";
import { useMessages } from "@/lib/i18n/client";
import { format } from "@/lib/i18n/format";
import styles from "@/styles/ui/copy-button.module.css";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const toast = useToast();
  const t = useMessages().ui.copy;

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast(format(t.copied, { label }));
    } catch {
      toast(t.failed, "error");
    }
  }

  return (
    <button type="button" className={styles.button} onClick={copy} aria-label={format(t.action, { label })}>
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <rect x="5.25" y="5.25" width="8" height="8" rx="1.75" stroke="currentColor" strokeWidth="1.4" />
        <path d="M10.75 5.25V4a1.75 1.75 0 0 0-1.75-1.75H4A1.75 1.75 0 0 0 2.25 4v5c0 .97.78 1.75 1.75 1.75h1.25" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    </button>
  );
}
