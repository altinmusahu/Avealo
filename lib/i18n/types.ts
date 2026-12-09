/**
 * The shape of every language file is the shape of messages/en.json: English
 * is the source of truth. lib/i18n/messages.ts type-checks each other
 * language against it, so a missing key is a compile error.
 */
import type en from "@/messages/en.json";

export type Messages = typeof en;
export type Namespace = keyof Messages;

/**
 * Namespaces sent to the browser for client components (useMessages()).
 * Everything else stays on the server and never enlarges the page payload.
 * Add a namespace here when a client component needs it; TypeScript rejects
 * useMessages().foo until you do.
 */
export const CLIENT_NAMESPACES = ["common", "nav", "home", "search", "settings", "cookies", "support"] as const satisfies readonly Namespace[];

export type ClientNamespace = (typeof CLIENT_NAMESPACES)[number];
export type ClientMessages = Pick<Messages, ClientNamespace>;
