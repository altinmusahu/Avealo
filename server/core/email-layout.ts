/**
 * Shared shell for transactional emails. Inline styles and tables only —
 * email clients ignore stylesheets and most modern CSS.
 */
import { DEFAULT_LOCALE, LOCALE_META, type Locale } from "@/lib/i18n/config";

/** Escapes text for safe use inside email HTML. Use on anything a user typed. */
export function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escapes user text and keeps its line breaks. */
export function escapeMultiline(text: string) {
  return escapeHtml(text).replace(/\r?\n/g, "<br>");
}

/** A label / value table, e.g. topic and order number. Values must already be safe HTML. */
export function detailsTable(rows: [label: string, valueHtml: string][]) {
  const cells = rows
    .map(
      ([label, value]) => `<tr>
        <td style="padding:8px 0;width:120px;font-size:13px;color:#5a6478;vertical-align:top">${escapeHtml(label)}</td>
        <td style="padding:8px 0;font-size:14px;color:#0b1324;vertical-align:top">${value}</td>
      </tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e3ecfa;border-bottom:1px solid #e3ecfa">${cells}</table>`;
}

/** A soft box for quoted text such as the customer's message. Content must already be safe HTML. */
export function quoteBox(contentHtml: string) {
  return `<div dir="auto" style="padding:16px 18px;border-radius:16px;background:#eef4fe;font-size:14px;line-height:1.6;color:#0b1324">${contentHtml}</div>`;
}

type LayoutOptions = {
  heading: string;
  /** Hidden text inbox lists show as the preview after the subject (plain text, escaped here). */
  preheader?: string;
  /** Short intro paragraph (plain text, escaped here). */
  intro?: string;
  /** Main content; must already be safe HTML. */
  bodyHtml: string;
  /** Small print under the content (plain text, escaped here). */
  footnote?: string;
  /** The language the texts are in; English for emails to our own team. */
  locale?: Locale;
  /** The line under the card (plain text, escaped here). */
  tagline?: string;
};

/**
 * A one-time code, kept as one unbroken run of digits so a double-click,
 * a long-press or Gmail's "Copy code" picks up exactly the code: spacing
 * comes from letter-spacing, never from spaces or one box per digit.
 */
export function codeBox(code: string, label: string) {
  // Codes are digits we generated, but escape anyway so this can't become an injection point.
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:16px;background:#eef4fe">
  <tr><td style="padding:18px 20px 0;font-size:13px;font-weight:600;color:#5a6478;text-align:center">${escapeHtml(label)}</td></tr>
  <tr><td style="padding:6px 10px 18px 20px;text-align:center;font-family:'JetBrains Mono',Consolas,Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:0.3em;color:#1a6dff;-webkit-user-select:all;user-select:all">${escapeHtml(code)}</td></tr>
</table>`;
}

export function renderEmail({
  heading,
  preheader,
  intro,
  bodyHtml,
  footnote,
  locale = DEFAULT_LOCALE,
  tagline = "Travel eSIMs, installed before take-off.",
}: LayoutOptions) {
  const { intl, dir } = LOCALE_META[locale];
  // Zero-width padding stops the inbox preview from running on into the email's body text.
  const preview = preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all">${escapeHtml(preheader)}${"&#8199;&#847;".repeat(40)}</div>`
    : "";
  return `<!doctype html>
<html lang="${intl}" dir="${dir}">
  <body dir="${dir}" style="margin:0;padding:0;background:#f4f8ff;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#0b1324">
    ${preview}
    <table role="presentation" dir="${dir}" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f8ff;padding:32px 16px">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:24px;padding:36px 32px">
            <tr><td style="font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#0b1324">Avealo</td></tr>
            <tr><td style="padding-top:24px;font-size:24px;font-weight:800;letter-spacing:-0.02em">${escapeHtml(heading)}</td></tr>
            ${intro ? `<tr><td style="padding-top:8px;font-size:15px;line-height:1.55;color:#5a6478">${escapeHtml(intro)}</td></tr>` : ""}
            <tr><td style="padding-top:24px">${bodyHtml}</td></tr>
            ${footnote ? `<tr><td style="padding-top:20px;font-size:13px;line-height:1.55;color:#5a6478">${escapeHtml(footnote)}</td></tr>` : ""}
          </table>
          <p style="margin:18px 0 0;font-size:12px;color:#8a93a6">${escapeHtml(tagline)}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
