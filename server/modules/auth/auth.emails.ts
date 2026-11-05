import { renderEmail } from "@/server/core/email-layout";
import type { MailMessage } from "@/server/core/mailer";

export function verificationCodeEmail(to: string, code: string): MailMessage {
  return {
    to,
    subject: `${code} is your Avealo verification code`,
    text: [
      `Your Avealo verification code is ${code}.`,
      "",
      "Enter it on the verification screen to finish creating your account. It expires in 10 minutes.",
      "",
      "If you didn't create an Avealo account, you can ignore this email.",
    ].join("\n"),
    html: renderEmail({
      heading: "Check your inbox",
      intro: "Enter this code on the verification screen to finish creating your account.",
      // `code` is six digits we generated, so it's safe to place directly.
      bodyHtml: `<div style="padding:18px 0;border-radius:16px;background:#eef4fe;text-align:center;font-family:'JetBrains Mono',Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:0.12em;color:#1a6dff">${code.split("").join(" ")}</div>`,
      footnote: "The code expires in 10 minutes. If you didn’t create an Avealo account, you can ignore this email.",
    }),
  };
}
