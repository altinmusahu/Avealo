import "server-only";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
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
