import type { MailMessage } from "@/server/core/mailer";

/**
 * The verification-code email. Inline styles and tables only — email clients
 * ignore stylesheets and most modern CSS.
 */
export function verificationCodeEmail(to: string, code: string): MailMessage {
  const digits = code.split("").join(" ");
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
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f4f8ff;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#0b1324">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f8ff;padding:32px 16px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border-radius:24px;padding:36px 32px">
            <tr>
              <td style="font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#0b1324">Avealo</td>
            </tr>
            <tr>
              <td style="padding-top:24px;font-size:24px;font-weight:800;letter-spacing:-0.02em">Check your inbox</td>
            </tr>
            <tr>
              <td style="padding-top:8px;font-size:15px;line-height:1.55;color:#5a6478">
                Enter this code on the verification screen to finish creating your account.
              </td>
            </tr>
            <tr>
              <td style="padding-top:24px">
                <div style="padding:18px 0;border-radius:16px;background:#eef4fe;text-align:center;font-family:'JetBrains Mono',Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:0.12em;color:#1a6dff">${digits}</div>
              </td>
            </tr>
            <tr>
              <td style="padding-top:20px;font-size:13px;line-height:1.55;color:#5a6478">
                The code expires in 10 minutes. If you didn’t create an Avealo account, you can ignore this email.
              </td>
            </tr>
          </table>
          <p style="margin:18px 0 0;font-size:12px;color:#8a93a6">Travel eSIMs, installed before take-off.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  };
}
