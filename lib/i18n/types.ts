/**
 * The shape of every language file is the shape of messages/en.json: English
 * is the source of truth. lib/i18n/messages.ts type-checks each other
 * language against it, so a missing key is a compile error.
 */
import type en from "@/messages/en.json";

export type Messages = typeof en;
export type Namespace = keyof Messages;

/**
 * Namespaces sent to the browser with every page, for useMessages(). Text only
 * some pages need goes through <PageMessages> and useNamespace() instead, and
 * everything else stays on the server.
 */
export const CLIENT_NAMESPACES = ["common", "units", "ui", "nav", "home", "search", "deviceLabels", "settings", "cookies", "support"] as const satisfies readonly Namespace[];

export type ClientNamespace = (typeof CLIENT_NAMESPACES)[number];
export type ClientMessages = Pick<Messages, ClientNamespace>;
