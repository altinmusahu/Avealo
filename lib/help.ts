/**
 * Help centre structure. The words are in the language files: topics in
 * help.topics.<id>, articles in help.items.<id>, contact topics in
 * contactForm.topics.<id>.
 */

export const HELP_TOPICS = [
  { id: "getting-started", icon: "star" },
  { id: "installing", icon: "download" },
  { id: "using-abroad", icon: "landing" },
  { id: "billing", icon: "card" },
  { id: "account", icon: "user" },
] as const;

export type HelpTopicId = (typeof HELP_TOPICS)[number]["id"];

/** In the order the help centre lists them. */
export const HELP_ARTICLES = [
  { id: "what-is-an-esim", topic: "getting-started" },
  { id: "keep-my-number", topic: "getting-started" },
  { id: "when-to-install", topic: "installing" },
  { id: "qr-wont-scan", topic: "installing" },
  { id: "install-twice", topic: "installing" },
  { id: "no-internet", topic: "using-abroad" },
  { id: "hotspot", topic: "using-abroad" },
  { id: "data-runs-out", topic: "billing" },
  { id: "top-up", topic: "billing" },
  { id: "refund", topic: "billing" },
  { id: "delete-account", topic: "account" },
] as const satisfies readonly { id: string; topic: HelpTopicId }[];

/* The values the contact form sends; the API checks them (SUPPORT_TOPICS on the server). */
export const CONTACT_TOPICS = ["before-buying", "installing", "no-connection", "billing", "other"] as const;
export type ContactTopic = (typeof CONTACT_TOPICS)[number];

/**
 * The three questions people arrive with (help.entries.<id>). Each opens the
 * right topic (and article), and offers the contact form with the matching
 * topic selected.
 */
export const HELP_ENTRY_POINTS = [
  { id: "before", topic: "getting-started", article: undefined, contactTopic: "before-buying" },
  { id: "install", topic: "installing", article: undefined, contactTopic: "installing" },
  { id: "noInternet", topic: "using-abroad", article: "no-internet", contactTopic: "no-connection" },
] as const satisfies readonly { id: string; topic: HelpTopicId; article?: string; contactTopic: ContactTopic }[];
