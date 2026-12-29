import type { ReactNode } from "react";
import { MessagesProvider } from "@/lib/i18n/client";
import { getMessages } from "@/lib/i18n/server";
import type { Messages, Namespace } from "@/lib/i18n/types";

/**
 * Sends extra text to the client components of one page, so the rest of the
 * site doesn't download it. They read it with useNamespace("plans").
 */
export async function PageMessages({ namespaces, children }: { namespaces: Namespace[]; children: ReactNode }) {
  const messages = await getMessages();
  const picked = Object.fromEntries(namespaces.map((name) => [name, messages[name]])) as Partial<Messages>;
  return <MessagesProvider messages={picked}>{children}</MessagesProvider>;
}
