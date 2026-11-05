import "server-only";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  /** Optional rich version; clients that can't show HTML fall back to `text`. */
  html?: string;
  /** Where replies go, e.g. the customer who filled in the contact form. */
  replyTo?: string;
};

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/** Development mailer: prints the email to the server console instead of sending it. */
export class ConsoleMailer implements Mailer {
  async send({ to, subject, text, replyTo }: MailMessage) {
    const reply = replyTo ? `\n   Reply-To: ${replyTo}` : "";
    console.info(`\n✉  To: ${to}${reply}\n   Subject: ${subject}\n\n${text.replace(/^/gm, "   ")}\n`);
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

  async send({ to, subject, text, html, replyTo }: MailMessage) {
    let res: Response;
    try {
      res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: this.from, to: [to], subject, text, html, reply_to: replyTo }),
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
