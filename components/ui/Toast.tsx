"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import styles from "@/styles/ui/toast.module.css";

type Toast = { id: number; text: string; tone: "default" | "error" };
type Show = (text: string, tone?: Toast["tone"]) => void;

const ToastContext = createContext<Show>(() => {});

/** Short, self-dismissing notices ("Saved", "Copied", "Coming soon") for the account area. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = useCallback<Show>((text, tone = "default") => {
    clearTimeout(timer.current);
    setToast({ id: Date.now(), text, tone });
    timer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={styles.region} role="status" aria-live="polite">
        {toast && (
          <p key={toast.id} className={styles.toast} data-tone={toast.tone}>
            {toast.text}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/** For actions whose backend isn't built yet. */
export function useComingSoon() {
  const show = useToast();
  return (what: string) => show(`${what} is coming soon.`);
}
