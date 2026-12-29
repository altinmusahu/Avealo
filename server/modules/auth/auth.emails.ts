import { COMPANY } from "@/lib/company";
import type { Locale } from "@/lib/i18n/config";
import { format } from "@/lib/i18n/format";
import { codeBox, escapeHtml } from "@/server/core/email-layout";
import { emailTexts } from "@/server/core/email-texts";
import type { MailMessage } from "@/server/core/mailer";

/** A one-time code, with what it's for: finishing sign-up or confirming a new address. */
async function codeEmail(to: string, code: string, locale: Locale, purpose: "verify" | "emailChange"): Promise<MailMessage> {
  const { t, render } = await emailTexts(locale);
  const texts = t[purpose];
  const line = format(t.code.line, { code });
  return {
    to,
    subject: format(texts.subject, { code }),
    text: [line, "", texts.enter, "", texts.footnote].join("\n"),
    html: render({
      heading: texts.heading,
      preheader: `${line} ${t.code.expires}`,
      intro: texts.enter,
      bodyHtml: codeBox(code, t.code.label),
      footnote: texts.footnote,
    }),
  };
}

export const verificationCodeEmail = (to: string, code: string, locale: Locale) => codeEmail(to, code, locale, "verify");

/** Sent to the new address when someone asks to move their account to it. */
export const emailChangeCodeEmail = (to: string, code: string, locale: Locale) => codeEmail(to, code, locale, "emailChange");

/** Sent to the old address once the change is done, so a hijacked account doesn't go unnoticed. */
export async function emailChangedNoticeEmail(to: string, newEmail: string, locale: Locale): Promise<MailMessage> {
  const { t: { emailChanged: t }, render } = await emailTexts(locale);
  const footnote = format(t.footnote, { support: COMPANY.email });
  return {
    to,
    subject: t.subject,
    text: [format(t.line, { email: newEmail }), "", t.next, "", footnote].join("\n"),
    html: render({
      heading: t.heading,
      intro: t.next,
      bodyHtml: `<div style="padding:14px 16px;border-radius:14px;background:#eef4fe;font-size:15px;font-weight:600;color:#0b1324;word-break:break-all">${escapeHtml(newEmail)}</div>`,
      footnote,
    }),
  };
}
