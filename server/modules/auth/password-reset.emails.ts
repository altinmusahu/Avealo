import type { Locale } from "@/lib/i18n/config";
import { format } from "@/lib/i18n/format";
import { escapeHtml } from "@/server/core/email-layout";
import { emailTexts } from "@/server/core/email-texts";
import type { MailMessage } from "@/server/core/mailer";

export async function passwordResetEmail(
  to: string,
  link: string,
  { minutes, requestedByAdmin }: { minutes: number; requestedByAdmin: boolean },
  locale: Locale,
): Promise<MailMessage> {
  const { t: { reset: t }, render } = await emailTexts(locale);
  const why = requestedByAdmin ? t.bySupport : t.asked;
  const footnote = format(t.footnote, { minutes });

  return {
    to,
    subject: t.subject,
    text: [why, "", t.button, link, "", footnote].join("\n"),
    html: render({
      heading: t.heading,
      intro: why,
      bodyHtml: `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:#5b5ce6">
          <a href="${escapeHtml(link)}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none">${escapeHtml(t.button)}</a>
        </td></tr></table>
        <p style="margin:18px 0 0;font-size:13px;line-height:1.55;color:#5a6478">${escapeHtml(t.paste)}<br><a href="${escapeHtml(link)}" dir="ltr" style="color:#5b5ce6;word-break:break-all">${escapeHtml(link)}</a></p>`,
      footnote,
    }),
  };
}
