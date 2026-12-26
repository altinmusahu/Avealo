import QRCode from "qrcode";
import { SITE_URL } from "@/lib/site";
import { detailsTable, escapeHtml, renderEmail } from "@/server/core/email-layout";
import type { MailAttachment, MailMessage } from "@/server/core/mailer";

export type EsimForEmail = { label: string; iccid: string; lpaString: string; phoneNumber?: string | null };

/** "LPA:1$smdp.example.com$MATCHING-ID" → manual-entry parts for phones without QR scanning. */
function splitLpa(lpa: string) {
  const [, smdp = "", code = ""] = lpa.split("$");
  return { smdp, code };
}

const invoiceNote = (orderNumber: string, invoice?: MailAttachment) =>
  invoice ? `Your invoice for order ${orderNumber} is attached as a PDF.` : null;

/** QR code and manual details for each eSIM. `invoice`, when given, is attached and mentioned. */
export async function esimDetailsEmail(
  to: string,
  orderNumber: string,
  esims: EsimForEmail[],
  invoice?: MailAttachment,
): Promise<MailMessage> {
  // Generated here and attached: the code must never be part of an image URL.
  const qrCodes = await Promise.all(
    esims.map(async (esim, index): Promise<MailAttachment> => ({
      filename: esims.length > 1 ? `esim-qr-${index + 1}.png` : "esim-qr.png",
      content: await QRCode.toBuffer(esim.lpaString, { type: "png", width: 480, margin: 2, errorCorrectionLevel: "M" }),
      contentId: `esim-qr-${index + 1}`,
    })),
  );
  const text = [
    `Here are the eSIM details for your Avealo order ${orderNumber}.`,
    "",
    ...esims.flatMap((esim) => {
      const { smdp, code } = splitLpa(esim.lpaString);
      return [
        esim.label,
        ...(esim.phoneNumber ? [`  Phone number: ${esim.phoneNumber}`] : []),
        `  ICCID: ${esim.iccid}`,
        `  Activation code (LPA): ${esim.lpaString}`,
        `  SM-DP+ address: ${smdp}`,
        `  Matching ID: ${code}`,
        "",
      ];
    }),
    "The QR code is attached as an image. Install the eSIM before you travel, and only install each eSIM once.",
  ].join("\n");

  const bodyHtml = esims
    .map((esim, index) => {
      const { smdp, code } = splitLpa(esim.lpaString);
      return `<p style="margin:0 0 8px;font-size:15px;font-weight:700">${escapeHtml(esim.label)}</p>
<p style="margin:0 0 16px;text-align:center"><img src="cid:esim-qr-${index + 1}" width="220" height="220" alt="QR code for installing your eSIM" style="border-radius:12px"></p>${detailsTable([
        ...(esim.phoneNumber ? [["Phone number", escapeHtml(esim.phoneNumber)] as [string, string]] : []),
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
      intro: `Scan the QR code with the phone you’re travelling with, or enter the details by hand. Order ${orderNumber}.`,
      bodyHtml,
      footnote: ["Install the eSIM before you travel, and only install each eSIM once.", invoiceNote(orderNumber, invoice)]
        .filter(Boolean)
        .join(" "),
    }),
    attachments: [...qrCodes, ...(invoice ? [invoice] : [])],
  };
}

function plainEmail(to: string, subject: string, heading: string, paragraphs: string[], extra: Partial<MailMessage> = {}): MailMessage {
  return {
    to,
    subject,
    text: paragraphs.join("\n\n"),
    html: renderEmail({
      heading,
      bodyHtml: paragraphs.map((text) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55">${escapeHtml(text)}</p>`).join(""),
    }),
    ...extra,
  };
}

export function topUpEmail(to: string, orderNumber: string, data: string, invoice?: MailAttachment): MailMessage {
  return plainEmail(
    to,
    `Your data has been added · ${orderNumber}`,
    "Your top-up is ready",
    [
      `We’ve added ${data} to your eSIM. You don’t need to install anything again.`,
      ...(invoice ? [invoiceNote(orderNumber, invoice)!] : []),
    ],
    { attachments: invoice ? [invoice] : undefined },
  );
}

export function delayEmail(to: string, orderNumber: string): MailMessage {
  return plainEmail(to, `Your eSIM is taking longer than usual · ${orderNumber}`, "Your eSIM is on its way", [
    `We’ve received your payment for order ${orderNumber}, but preparing your eSIM is taking longer than usual.`,
    "You don’t need to do anything, and please don’t order again. We’ll email it to you as soon as it’s ready. If we can’t deliver it, we’ll refund you in full.",
    `Questions, or travelling soon? Write to us at ${SITE_URL}/contact/.`,
  ]);
}

export function lowDataEmail(to: string, label: string, remainingMb: number, topUpUrl: string | null): MailMessage {
  return plainEmail(to, "Your eSIM is running low on data", "Running low on data", [
    `Your ${label} eSIM has about ${remainingMb} MB left.`,
    topUpUrl ? `You can add more data to the same eSIM here, if your plan offers it: ${topUpUrl}` : "Switch to Wi‑Fi for big downloads to make it last.",
  ]);
}
