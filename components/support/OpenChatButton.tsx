"use client";

import { openSupportChat } from "@/lib/support";

/** A button anywhere on the site that opens the support chat widget. */
export function OpenChatButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={openSupportChat}>
      {children}
    </button>
  );
}
