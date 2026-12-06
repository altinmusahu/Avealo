import { codeBox, escapeHtml, renderEmail } from "@/server/core/email-layout";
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
      preheader: `Your Avealo verification code is ${code}. It expires in 10 minutes.`,
      intro: "Enter this code on the verification screen to finish creating your account.",
      bodyHtml: codeBox(code, "Your verification code"),
      footnote: "The code expires in 10 minutes. If you didn’t create an Avealo account, you can ignore this email.",
    }),
  };
}

/** Sent to the new address when someone asks to move their account to it. */
export function emailChangeCodeEmail(to: string, code: string): MailMessage {
  return {
    to,
    subject: `${code} is your Avealo email change code`,
    text: [
      `Your Avealo verification code is ${code}.`,
      "",
      "Enter it in your account settings to use this email address for your Avealo account. It expires in 10 minutes.",
      "",
      "If you didn't ask for this, you can ignore this email — nothing changes.",
    ].join("\n"),
    html: renderEmail({
      heading: "Confirm your new email",
      preheader: `Your Avealo verification code is ${code}. It expires in 10 minutes.`,
      intro: "Enter this code in your account settings to use this address for your Avealo account.",
      bodyHtml: codeBox(code, "Your verification code"),
      footnote: "The code expires in 10 minutes. If you didn’t ask for this, you can ignore this email — nothing changes.",
    }),
  };
}

/** Sent to the old address once the change is done, so a hijacked account doesn't go unnoticed. */
export function emailChangedNoticeEmail(to: string, newEmail: string): MailMessage {
  return {
    to,
    subject: "Your Avealo email address was changed",
    text: [
      `The email address of your Avealo account was changed to ${newEmail}.`,
      "",
      "From now on, sign in and receive your eSIMs and receipts at the new address.",
      "",
      "If you didn't make this change, contact us right away at info@avealo.com.",
    ].join("\n"),
    html: renderEmail({
      heading: "Your email address was changed",
      intro: "From now on, sign in and receive your eSIMs and receipts at the new address.",
      bodyHtml: `<div style="padding:14px 16px;border-radius:14px;background:#eef4fe;font-size:15px;font-weight:600;color:#0b1324;word-break:break-all">${escapeHtml(newEmail)}</div>`,
      footnote: "If you didn’t make this change, contact us right away at info@avealo.com.",
    }),
  };
}
