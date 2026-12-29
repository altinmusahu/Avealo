import type { Locale } from "@/lib/i18n/config";
import { format } from "@/lib/i18n/format";
import { detailsTable, escapeHtml, escapeMultiline, quoteBox, renderEmail } from "@/server/core/email-layout";
import { emailTexts } from "@/server/core/email-texts";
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
export async function customerConfirmationEmail(
  input: ContactInput,
  supportInbox: string,
  includeMessage: boolean,
  locale: Locale,
): Promise<MailMessage> {
  const { messages, t: { contact: t, hi, team }, render, href } = await emailTexts(locale);
  const name = input.name.trim().split(/\s+/)[0];
  const values = { topic: messages.contactForm.topics[input.topic], order: input.orderNumber ?? "" };
  const body = format(input.orderNumber ? t.bodyOrder : t.body, values);
  const faq = href("/faq/");

  return {
    to: input.email,
    // Replies from the customer land in the support inbox, not a no-reply address.
    replyTo: supportInbox,
    subject: t.subject,
    text: [
      format(hi, { name }),
      "",
      body,
      ...(includeMessage ? ["", t.yourMessage, input.message] : []),
      "",
      t.more,
      ...(includeMessage ? [] : [`${t.faq.replace(/<\/?link>/g, "")} ${faq}`]),
      "",
      team,
    ].join("\n"),
    html: render({
      heading: format(t.heading, { name }),
      intro: body,
      bodyHtml: includeMessage
        ? `<p style="margin:0 0 10px;font-size:13px;color:#5a6478">${escapeHtml(t.yourMessage)}</p>${quoteBox(escapeMultiline(input.message))}`
        : `<p style="margin:0;font-size:14px;line-height:1.6;color:#0b1324">${t.faq.replace("<link>", `<a href="${escapeHtml(faq)}" style="color:#1a6dff">`).replace("</link>", "</a>")}</p>`,
      footnote: `${t.more} ${t.ignore}`,
    }),
  };
}
