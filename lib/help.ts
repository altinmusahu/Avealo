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

export type HelpArticle = {
  id: string;
  topic: HelpTopicId;
  question: string;
  answer: string;
};

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: "what-is-an-esim",
    topic: "getting-started",
    question: "What is an eSIM?",
    answer:
      "An eSIM is a digital SIM built into your phone. Instead of inserting a plastic card, you scan a QR code and the plan downloads to your phone.",
  },
  {
    id: "keep-my-number",
    topic: "getting-started",
    question: "Will I keep my phone number?",
    answer:
      "Yes. Your home SIM stays on for calls and texts. Avealo runs alongside it as a second line used only for mobile data.",
  },
  {
    id: "when-to-install",
    topic: "installing",
    question: "When should I install my eSIM?",
    answer:
      "Install it at home, on Wi‑Fi, a day or two before you fly. Your plan’s validity only starts when it first connects at your destination, so installing early doesn’t use any days.",
  },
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
  {
    id: "top-up",
    topic: "billing",
    question: "How do I top up?",
    answer:
      "Open My eSIMs, choose the eSIM you’re using, and pick a size under “Add more data”. The data is added to the same eSIM, with no reinstall needed.",
  },
  {
    id: "refund",
    topic: "billing",
    question: "Can I get a refund?",
    answer:
      "eSIMs that were never installed can be refunded within [X] days of purchase. Once installed or activated, we can only refund if the eSIM doesn’t work because of a fault on our side. See our Terms & conditions for details.",
  },
  {
    id: "delete-account",
    topic: "account",
    question: "How do I delete my account?",
    answer:
      "Go to My account › Settings › Delete account. Installed eSIMs keep working until they expire, and receipts are kept as long as the law requires.",
  },
];
