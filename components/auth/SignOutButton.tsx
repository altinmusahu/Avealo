"use client";

import { useRouter } from "@/lib/i18n/navigation";
import { useState } from "react";
import { api } from "@/lib/api";

/** Ends the session server-side, then navigates (defaults to the log-in page). */
export function SignOutButton({
  className,
  children,
  to = "/login",
}: {
  className?: string;
  children: React.ReactNode;
  to?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function signOut() {
    setPending(true);
    await api("/auth/logout", { method: "POST" });
    router.replace(to);
    router.refresh();
  }

  return (
    <button type="button" className={className} onClick={signOut} disabled={pending}>
      {children}
    </button>
  );
}
