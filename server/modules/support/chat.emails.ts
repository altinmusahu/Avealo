import { SITE_URL } from "@/lib/site";
import { detailsTable, escapeHtml, escapeMultiline, quoteBox, renderEmail } from "@/server/core/email-layout";
import type { MailMessage } from "@/server/core/mailer";

/** Where the team reads chats. Set ADMIN_URL when the panel moves elsewhere. */
const ADMIN_URL = (process.env.ADMIN_URL || "https://avealo-admin.up.railway.app").replace(/\/+$/, "");

type Customer = { id: string; name: string; email: string; userId: string | null };

/** To the support inbox when a visitor starts a chat. */
export function newChatEmail(chat: Customer, message: string, supportInbox: string): MailMessage {
  const link = `${ADMIN_URL}/support/?id=${encodeURIComponent(chat.id)}`;
  const account = chat.userId ? `Signed in (user ${chat.userId})` : "Guest";

  return {
    to: supportInbox,
    replyTo: chat.email,
    subject: `[Chat] New chat — ${chat.name}`,
    text: [
      `From: ${chat.name} <${chat.email}>`,
      `Account: ${account}`,
      "",
      message,
      "",
      `Answer in the admin panel: ${link}`,
    ].join("\n"),
    html: renderEmail({
      heading: "New chat on the website",
      intro: "A visitor started a chat. Answer in the admin panel so they see the reply in the chat window.",
      bodyHtml: [
        detailsTable([
          ["From", `${escapeHtml(chat.name)} &lt;${escapeHtml(chat.email)}&gt;`],
          ["Account", escapeHtml(account)],
        ]),
        `<div style="height:20px"></div>`,
        quoteBox(escapeMultiline(message)),
        `<p style="margin:24px 0 0"><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#1a6dff;color:#ffffff;font-weight:700;text-decoration:none">Open the chat</a></p>`,
      ].join(""),
    }),
  };
}

/** To the customer when the team replied and the chat window isn't open. */
export function chatReplyEmail(chat: Customer, reply: string, supportInbox: string): MailMessage {
  const firstName = chat.name.trim().split(/\s+/)[0];
  const from = "Avealo support";
  const link = `${SITE_URL}/?chat=open`;

  return {
    to: chat.email,
    replyTo: supportInbox,
    subject: "You have a reply from Avealo support",
    text: [
      `Hi ${firstName},`,
      "",
      `${from} replied to your chat:`,
      "",
      reply,
      "",
      `Continue the chat on ${link}, or reply to this email.`,
      "",
      "— The Avealo team",
    ].join("\n"),
    html: renderEmail({
      heading: `Hi ${firstName}, you have a reply`,
      preheader: reply.slice(0, 120),
      intro: `${from} replied to your chat:`,
      bodyHtml: [
        quoteBox(escapeMultiline(reply)),
        `<p style="margin:24px 0 0"><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#1a6dff;color:#ffffff;font-weight:700;text-decoration:none">Continue the chat</a></p>`,
      ].join(""),
      footnote: "You can also reply to this email. If you didn’t contact Avealo, you can ignore it.",
    }),
  };
}
