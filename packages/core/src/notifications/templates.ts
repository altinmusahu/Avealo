/**
 * Plain, inline-styled transactional emails. Every template returns both HTML and text.
 * Keep them boring: email clients render little else reliably.
 */

export type RenderedEmail = { subject: string; html: string; text: string };

const escape = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

function layout(title: string, body: string) {
  return `<!doctype html>
<html><body style="margin:0;background:#faf4ee;font-family:Arial,Helvetica,sans-serif;color:#151312">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px">
<tr><td style="padding:32px">
<p style="margin:0 0 24px;font-size:18px;font-weight:900">Route<span style="color:#b3241d">66</span> <span style="font-size:11px;color:#5f5955">eSIM</span></p>
<h1 style="margin:0 0 16px;font-size:24px">${escape(title)}</h1>
${body}
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;color:#8d8681">Route66 eSIM · You received this email because of activity on your account.</p>
</td></tr></table></body></html>`;
}

const paragraph = (text: string) =>
  `<p style="margin:0 0 16px;font-size:15px;line-height:1.5">${escape(text)}</p>`;

const button = (label: string, url: string) =>
  `<p style="margin:24px 0"><a href="${escape(url)}" style="display:inline-block;background:#b3241d;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:999px">${escape(label)}</a></p>`;

export function verifyEmailTemplate(input: { url: string }): RenderedEmail {
  const subject = "Confirm your email";
  return {
    subject,
    html: layout(
      subject,
      paragraph("Confirm your email address to finish setting up your Route66 account.") +
        button("Confirm email", input.url) +
        paragraph("If you did not create an account, you can ignore this email."),
    ),
    text: `Confirm your email address to finish setting up your Route66 account:\n${input.url}\n\nIf you did not create an account, you can ignore this email.`,
  };
}

export function resetPasswordTemplate(input: { url: string }): RenderedEmail {
  const subject = "Reset your password";
  return {
    subject,
    html: layout(
      subject,
      paragraph("Someone asked to reset the password of your Route66 account.") +
        button("Choose a new password", input.url) +
        paragraph("If it was not you, ignore this email — your password stays the same."),
    ),
    text: `Reset your Route66 password:\n${input.url}\n\nIf it was not you, ignore this email — your password stays the same.`,
  };
}
