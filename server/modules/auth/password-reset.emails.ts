import { escapeHtml, renderEmail } from "@/server/core/email-layout";
import type { MailMessage } from "@/server/core/mailer";

export function passwordResetEmail(
  to: string,
  link: string,
  { minutes, requestedByAdmin }: { minutes: number; requestedByAdmin: boolean },
): MailMessage {
  const why = requestedByAdmin
    ? "Avealo support sent you this link so you can set a new password."
    : "Someone (hopefully you) asked to reset the password for this Avealo account.";

  return {
    to,
    subject: "Reset your Avealo password",
    text: [
      why,
      "",
      `Choose a new password here (the link works once and expires in ${minutes} minutes):`,
      link,
      "",
      "If you didn't ask for this, you can ignore this email — your password stays the same.",
    ].join("\n"),
    html: renderEmail({
      heading: "Reset your password",
      intro: why,
      bodyHtml: `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:#5b5ce6">
          <a href="${escapeHtml(link)}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none">Choose a new password</a>
        </td></tr></table>
        <p style="margin:18px 0 0;font-size:13px;line-height:1.55;color:#5a6478">Or paste this link into your browser:<br><a href="${escapeHtml(link)}" style="color:#5b5ce6;word-break:break-all">${escapeHtml(link)}</a></p>`,
      footnote: `The link works once and expires in ${minutes} minutes. If you didn’t ask for this, you can ignore this email — your password stays the same.`,
    }),
  };
}
