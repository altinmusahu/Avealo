import "server-only";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
};

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/** Development mailer: prints the email to the server console instead of sending it. */
export class ConsoleMailer implements Mailer {
  async send({ to, subject, text }: MailMessage) {
    console.info(`\n✉  To: ${to}\n   Subject: ${subject}\n\n${text.replace(/^/gm, "   ")}\n`);
  }
}
