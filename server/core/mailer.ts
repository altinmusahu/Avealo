import "server-only";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  /** Optional rich version; clients that can't show HTML fall back to `text`. */
  html?: string;
  /** Where replies go, e.g. the customer who filled in the contact form. */
  replyTo?: string;
  /** Files sent with the email, e.g. the invoice PDF. */
  attachments?: MailAttachment[];
};

export type MailAttachment = {
  /** The extension sets the file type, e.g. "invoice.pdf". */
  filename: string;
  content: Uint8Array;
  /** Set to show the file inside the email: <img src="cid:…">. */
  contentId?: string;
};

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/**
 * Development mailer: prints the email to the server console instead of
 * sending it. In production the text is left out, since server logs must not
 * hold eSIM activation codes.
 */
export class ConsoleMailer implements Mailer {
  async send({ to, subject, text, replyTo, attachments = [] }: MailMessage) {
    const reply = replyTo ? `\n   Reply-To: ${replyTo}` : "";
    const files = attachments
      .map((file) => `\n   Attachment: ${file.filename} (${Math.ceil(file.content.byteLength / 1024)} KB)`)
      .join("");
    if (process.env.NODE_ENV === "production") {
      console.warn("Email not sent: RESEND_API_KEY isn’t set");
      throw new MailDeliveryError("No email provider is configured");
    }
    console.info(`\n✉  To: ${to}${reply}\n   Subject: ${subject}${files}\n\n${text.replace(/^/gm, "   ")}\n`);
  }
}

/** Thrown when the email provider refuses or can't be reached. */
export class MailDeliveryError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "MailDeliveryError";
  }
}

/** Sends through Resend's REST API (https://resend.com/docs/api-reference/emails/send-email). */
export class ResendMailer implements Mailer {
  constructor(
    private readonly apiKey: string,
    /** e.g. "Avealo <hello@avealo.com>" — the domain must be verified in Resend. */
    private readonly from: string,
  ) {}

  async send({ to, subject, text, html, replyTo, attachments }: MailMessage) {
    // Resend takes file contents base64-encoded.
    const files = attachments?.map(({ filename, content, contentId }) => ({
      filename,
      content: Buffer.from(content).toString("base64"),
      ...(contentId && { content_id: contentId }),
    }));
    let res: Response;
    try {
      res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: this.from, to: [to], subject, text, html, reply_to: replyTo, attachments: files }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      throw new MailDeliveryError(`Resend unreachable: ${(err as Error).message}`);
    }

    if (!res.ok) {
      // Resend explains the problem (unverified domain, bad recipient…) in `message`.
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      throw new MailDeliveryError(`Resend rejected the email: ${body?.message ?? res.statusText}`, res.status);
    }
  }
}
