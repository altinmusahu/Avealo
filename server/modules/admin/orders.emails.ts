import QRCode from "qrcode";
import type { Locale } from "@/lib/i18n/config";
import { format } from "@/lib/i18n/format";
import { detailsTable, escapeHtml } from "@/server/core/email-layout";
import { emailTexts } from "@/server/core/email-texts";
import type { MailAttachment, MailMessage } from "@/server/core/mailer";

export type EsimForEmail = { label: string; iccid: string; lpaString: string; phoneNumber?: string | null };

/** "LPA:1$smdp.example.com$MATCHING-ID" → manual-entry parts for phones without QR scanning. */
function splitLpa(lpa: string) {
  const [, smdp = "", code = ""] = lpa.split("$");
  return { smdp, code };
}

/** A code or address, which reads left to right in every language. */
const code = (value: string, style = "") => `<code dir="ltr"${style && ` style="${style}"`}>${escapeHtml(value)}</code>`;

/** QR code and manual details for each eSIM. `invoice`, when given, is attached and mentioned. */
export async function esimDetailsEmail(
  to: string,
  order: string,
  esims: EsimForEmail[],
  locale: Locale,
  invoice?: MailAttachment,
): Promise<MailMessage> {
  const { t: { esim: t, invoiceAttached }, render } = await emailTexts(locale);
  // Generated here and attached: the code must never be part of an image URL.
  const qrCodes = await Promise.all(
    esims.map(async (esim, index): Promise<MailAttachment> => ({
      filename: esims.length > 1 ? `esim-qr-${index + 1}.png` : "esim-qr.png",
      content: await QRCode.toBuffer(esim.lpaString, { type: "png", width: 480, margin: 2, errorCorrectionLevel: "M" }),
      contentId: `esim-qr-${index + 1}`,
    })),
  );
  const text = [
    format(t.textIntro, { order }),
    "",
    ...esims.flatMap((esim) => {
      const parts = splitLpa(esim.lpaString);
      return [
        esim.label,
        ...(esim.phoneNumber ? [`  ${t.phone}: ${esim.phoneNumber}`] : []),
        `  ICCID: ${esim.iccid}`,
        `  ${t.activationCode}: ${esim.lpaString}`,
        `  ${t.smdp}: ${parts.smdp}`,
        `  ${t.matchingId}: ${parts.code}`,
        "",
      ];
    }),
    `${t.attached} ${t.once}`,
  ].join("\n");

  const bodyHtml = esims
    .map((esim, index) => {
      const parts = splitLpa(esim.lpaString);
      return `<p style="margin:0 0 8px;font-size:15px;font-weight:700">${escapeHtml(esim.label)}</p>
<p style="margin:0 0 16px;text-align:center"><img src="cid:esim-qr-${index + 1}" width="220" height="220" alt="${escapeHtml(t.qrAlt)}" style="border-radius:12px"></p>${detailsTable([
        ...(esim.phoneNumber ? [[t.phone, `<span dir="ltr">${escapeHtml(esim.phoneNumber)}</span>`] as [string, string]] : []),
        ["ICCID", code(esim.iccid)],
        // The invisible left-to-right mark keeps the + behind it in Arabic.
        ["SM-DP+\u200e", code(parts.smdp)],
        [t.matchingId, code(parts.code)],
        [t.lpa, code(esim.lpaString, "word-break:break-all")],
      ])}`;
    })
    .join('<div style="height:20px"></div>');

  return {
    to,
    subject: format(t.subject, { order }),
    text,
    html: render({
      heading: t.heading,
      intro: format(t.scan, { order }),
      bodyHtml,
      footnote: [t.once, invoice && format(invoiceAttached, { order })].filter(Boolean).join(" "),
    }),
    attachments: [...qrCodes, ...(invoice ? [invoice] : [])],
  };
}

type Render = Awaited<ReturnType<typeof emailTexts>>["render"];

function plainEmail(render: Render, to: string, subject: string, heading: string, paragraphs: string[], invoice?: MailAttachment): MailMessage {
  return {
    to,
    subject,
    text: paragraphs.join("\n\n"),
    html: render({
      heading,
      bodyHtml: paragraphs.map((text) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55">${escapeHtml(text)}</p>`).join(""),
    }),
    attachments: invoice && [invoice],
  };
}

export async function topUpEmail(to: string, order: string, data: string, locale: Locale, invoice?: MailAttachment) {
  const { t: { topUp: t, invoiceAttached }, render } = await emailTexts(locale);
  const paragraphs = [format(t.body, { data }), ...(invoice ? [format(invoiceAttached, { order })] : [])];
  return plainEmail(render, to, format(t.subject, { order }), t.heading, paragraphs, invoice);
}

export async function delayEmail(to: string, order: string, locale: Locale) {
  const { t: { delay: t }, render, href } = await emailTexts(locale);
  return plainEmail(render, to, format(t.subject, { order }), t.heading, [
    format(t.received, { order }),
    t.wait,
    format(t.questions, { url: href("/contact/") }),
  ]);
}

/** `esimId` is set when the eSIM is in an account: topping up needs one, so only then is there a link. */
export async function lowDataEmail(to: string, label: string, data: string, locale: Locale, esimId: string | null) {
  const { t: { lowData: t }, render, href } = await emailTexts(locale);
  return plainEmail(render, to, t.subject, t.heading, [
    format(t.left, { label, data }),
    esimId ? format(t.topUp, { url: href(`/account/esims/${esimId}/`) }) : t.wifi,
  ]);
}
