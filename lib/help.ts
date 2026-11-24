/**
 * Help centre articles. Static for now; values in [BRACKETS] are placeholders
 * to fill in before launch.
 */

export type HelpTopicId = "getting-started" | "installing" | "using-abroad" | "billing" | "account";

export const HELP_TOPICS: { id: HelpTopicId; label: string; icon: "star" | "download" | "landing" | "card" | "user" }[] = [
  { id: "getting-started", label: "Getting started", icon: "star" },
  { id: "installing", label: "Installing", icon: "download" },
  { id: "using-abroad", label: "Using abroad", icon: "landing" },
  { id: "billing", label: "Top-ups & billing", icon: "card" },
  { id: "account", label: "My account", icon: "user" },
];

/**
 * The three questions people arrive with. Each opens the right topic (and
 * article), and offers the contact form with the matching topic selected.
 */
export const HELP_ENTRY_POINTS: {
  label: string;
  body: string;
  topic: HelpTopicId;
  article?: string;
  contactTopic: "before-buying" | "installing" | "no-connection";
}[] = [
  { label: "Before you buy", body: "Coverage, compatibility and keeping your number.", topic: "getting-started", contactTopic: "before-buying" },
  { label: "Install my eSIM", body: "QR codes, manual codes and installing on the same phone.", topic: "installing", contactTopic: "installing" },
  { label: "I landed but have no internet", body: "Three settings to check before you contact us.", topic: "using-abroad", article: "no-internet", contactTopic: "no-connection" },
];

export type HelpArticle = {
  id: string;
  topic: HelpTopicId;
  question: string;
  answer: string;
};

export const TRAVEL_FAQ = {
  keepNumber: {
    id: "keep-my-number",
    topic: "getting-started",
    question: "Can I keep my number with an eSIM?",
    answer:
      "Yes. On compatible dual-SIM phones, you can keep your regular number for calls and texts while using an Avealo eSIM for mobile data. Your home carrier may charge roaming fees for calls or texts abroad.",
  },
  installation: {
    id: "when-to-install",
    topic: "installing",
    question: "When should I install and activate my eSIM?",
    answer:
      "Install your eSIM before travelling while connected to Wi-Fi. Activation and validity rules depend on your plan, so check your plan details before departure.",
  },
  dataRunsOut: {
    id: "data-runs-out",
    topic: "billing",
    question: "What happens when my eSIM data runs out?",
    answer: "You can top up eligible eSIM plans or purchase a new plan when your data runs out.",
  },
} satisfies Record<string, HelpArticle>;

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: "what-is-an-esim",
    topic: "getting-started",
    question: "What is an eSIM?",
    answer:
      "An eSIM is a digital SIM built into your phone. Instead of inserting a plastic card, you scan a QR code and the plan downloads to your phone.",
  },
  TRAVEL_FAQ.keepNumber,
  TRAVEL_FAQ.installation,
  {
    id: "qr-wont-scan",
    topic: "installing",
    question: "My QR code won’t scan. What now?",
    answer:
      "Turn your screen brightness up, or open the QR code on a second device. You can also skip the QR code: copy the manual activation code from your eSIM page in My account and enter it in your phone’s eSIM settings.",
  },
  {
    id: "install-twice",
    topic: "installing",
    question: "Can I install the same eSIM twice?",
    answer:
      "Usually not. Most eSIMs can only be installed once, so don’t delete Avealo from your phone after installing it. If you removed it by mistake, contact us with your order number.",
  },
  {
    id: "no-internet",
    topic: "using-abroad",
    question: "I landed but have no internet",
    answer:
      "Make sure the Avealo line is switched on, selected for mobile data, and has data roaming turned on. If it still doesn’t connect, restart your phone and give it a minute to find a partner network.",
  },
  {
    id: "hotspot",
    topic: "using-abroad",
    question: "Can I use hotspot?",
    answer:
      "Yes, you can share your data with a laptop or a travel buddy wherever the local network allows it. Hotspot data counts towards your plan like any other data.",
  },
  TRAVEL_FAQ.dataRunsOut,
  {
    id: "top-up",
    topic: "billing",
    question: "How do I top up?",
    answer:
      "If your plan is eligible, open My eSIMs, choose the eSIM you’re using, and pick a size under “Add more data”. The data is added to the same eSIM without reinstalling it.",
  },
  {
    id: "refund",
    topic: "billing",
    question: "Can I get a refund?",
    answer:
      "eSIMs that were never installed can be refunded within 5 days of purchase. Once installed or activated, we can only refund if the eSIM doesn’t work because of a fault on our side. See our Terms & conditions for details.",
  },
  {
    id: "delete-account",
    topic: "account",
    question: "How do I delete my account?",
    answer:
      "Go to My account › Settings › Delete account. Installed eSIMs keep working until they expire, and receipts are kept as long as the law requires.",
  },
];

/* Mirrors SUPPORT_TOPIC_LABELS on the server; the API validates the value. */
export const CONTACT_TOPICS = [
  { value: "before-buying", label: "Before buying" },
  { value: "installing", label: "Installing" },
  { value: "no-connection", label: "No connection" },
  { value: "billing", label: "Billing & refunds" },
  { value: "other", label: "Something else" },
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number]["value"];
