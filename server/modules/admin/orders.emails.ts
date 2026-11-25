import { detailsTable, escapeHtml, renderEmail } from "@/server/core/email-layout";
import type { MailAttachment, MailMessage } from "@/server/core/mailer";

export type EsimForEmail = { label: string; iccid: string; lpaString: string };

/** "LPA:1$smdp.example.com$MATCHING-ID" → manual-entry parts for phones without QR scanning. */
function splitLpa(lpa: string) {
  const [, smdp = "", code = ""] = lpa.split("$");
  return { smdp, code };
}

/** `invoice`, when given, is attached and mentioned in the email. */
export function esimDetailsEmail(
  to: string,
  orderNumber: string,
  esims: EsimForEmail[],
  invoice?: MailAttachment,
): MailMessage {
  const invoiceNote = invoice ? `Your invoice for order ${orderNumber} is attached as a PDF.` : null;
  const text = [
    `Here are the eSIM details for your Avealo order ${orderNumber}.`,
    "",
    ...esims.flatMap((esim) => {
      const { smdp, code } = splitLpa(esim.lpaString);
      return [
        esim.label,
        `  ICCID: ${esim.iccid}`,
        `  Activation code (LPA): ${esim.lpaString}`,
        `  SM-DP+ address: ${smdp}`,
        `  Matching ID: ${code}`,
        "",
      ];
    }),
    "Install the eSIM before you travel, and only install each eSIM once.",
  ].join("\n");

  const bodyHtml = esims
    .map((esim) => {
      const { smdp, code } = splitLpa(esim.lpaString);
      return `<p style="margin:0 0 8px;font-size:15px;font-weight:700">${escapeHtml(esim.label)}</p>${detailsTable([
        ["ICCID", `<code>${escapeHtml(esim.iccid)}</code>`],
        ["SM-DP+", `<code>${escapeHtml(smdp)}</code>`],
        ["Matching ID", `<code>${escapeHtml(code)}</code>`],
        ["LPA code", `<code style="word-break:break-all">${escapeHtml(esim.lpaString)}</code>`],
      ])}`;
    })
    .join('<div style="height:20px"></div>');

  return {
    to,
    subject: `Your eSIM details · ${orderNumber}`,
    text,
    html: renderEmail({
      heading: "Your eSIM details",
      intro: `Here are the installation details for order ${orderNumber}.`,
      bodyHtml,
      footnote: ["Install the eSIM before you travel, and only install each eSIM once.", invoiceNote]
        .filter(Boolean)
        .join(" "),
    }),
    attachments: invoice ? [invoice] : undefined,
  };
}
