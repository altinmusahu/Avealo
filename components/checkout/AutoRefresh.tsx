"use client";

import { useRouter } from "@/lib/i18n/navigation";
import { useEffect } from "react";

/** Re-renders the server page every `everyMs` while the tab is visible (e.g. while an eSIM is allocated). */
export function AutoRefresh({ everyMs }: { everyMs: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, everyMs);
    return () => window.clearInterval(timer);
  }, [router, everyMs]);
  return null;
}
