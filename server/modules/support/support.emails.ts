import { SITE_URL } from "@/lib/site";
import { detailsTable, escapeHtml, escapeMultiline, quoteBox, renderEmail } from "@/server/core/email-layout";
import type { MailMessage } from "@/server/core/mailer";
import { SUPPORT_TOPIC_LABELS, type ContactInput } from "./support.types";

/** The message the support team receives; replying goes straight to the customer. */
export function supportNotificationEmail(input: ContactInput, supportInbox: string, userId?: string): MailMessage {
  const topic = SUPPORT_TOPIC_LABELS[input.topic];
  const order = input.orderNumber ? ` · ${input.orderNumber}` : "";
  const account = userId ? `Signed in (user ${userId})` : "Not signed in";

  return {
    to: supportInbox,
    replyTo: input.email,
    subject: `[Support] ${topic}${order} — ${input.name}`,
    text: [
      `From: ${input.name} <${input.email}>`,
      `Topic: ${topic}`,
      `Order: ${input.orderNumber ?? "—"}`,
      `Account: ${account}`,
      "",
      input.message,
      "",
      "Reply to this email to answer the customer directly.",
    ].join("\n"),
    html: renderEmail({
      heading: `New message: ${topic}`,
      intro: "Someone used the contact form. Reply to this email to answer them directly.",
      bodyHtml: [
        detailsTable([
          ["From", `${escapeHtml(input.name)} &lt;<a href="mailto:${escapeHtml(input.email)}" style="color:#1a6dff">${escapeHtml(input.email)}</a>&gt;`],
          ["Topic", escapeHtml(topic)],
          ["Order", input.orderNumber ? `<span style="font-family:Consolas,monospace">${escapeHtml(input.orderNumber)}</span>` : "—"],
          ["Account", escapeHtml(account)],
        ]),
        `<div style="height:20px"></div>`,
        quoteBox(escapeMultiline(input.message)),
      ].join(""),
    }),
  };
}

/**
 * "We've got your message" for the customer. The copy of their message is
 * only included when `includeMessage` is true — i.e. the sender proved they
 * own the address by being signed in with it — so the form can't be used to
 * send arbitrary text to other people.
 */
export function customerConfirmationEmail(
  input: ContactInput,
  supportInbox: string,
  includeMessage: boolean,
): MailMessage {
  const topic = SUPPORT_TOPIC_LABELS[input.topic];
  const firstName = input.name.trim().split(/\s+/)[0];
  const order = input.orderNumber ? ` for order ${input.orderNumber}` : "";

  return {
    to: input.email,
    // Replies from the customer land in the support inbox, not a no-reply address.
    replyTo: supportInbox,
    subject: "We’ve got your message — Avealo support",
    text: [
      `Hi ${firstName},`,
      "",
      `Thanks for getting in touch about “${topic}”${order}. Our team will reply to this address as soon as possible.`,
      ...(includeMessage ? ["", "Your message:", input.message] : []),
      "",
      "You can reply to this email to add anything else.",
      ...(includeMessage ? [] : [`Meanwhile, many questions are answered in our help centre: ${SITE_URL}/help`]),
      "",
      "— The Avealo team",
    ].join("\n"),
    html: renderEmail({
      heading: `Thanks, ${firstName}`,
      intro: `We’ve got your message about “${topic}”${order}. Our team will reply to this address as soon as possible.`,
      bodyHtml: includeMessage
        ? `<p style="margin:0 0 10px;font-size:13px;color:#5a6478">Your message</p>${quoteBox(escapeMultiline(input.message))}`
        : `<p style="margin:0;font-size:14px;line-height:1.6;color:#0b1324">Meanwhile, many questions are answered in our <a href="${SITE_URL}/help" style="color:#1a6dff">help centre</a>.</p>`,
      footnote: "You can reply to this email to add anything else. If you didn’t contact Avealo, you can ignore it.",
    }),
  };
}
