import { Resend } from "resend";
import type { Logger } from "../logger.ts";

export type EmailAttachment = {
  filename: string;
  content: Buffer;
  /** Set to reference the attachment inline from HTML as `cid:<contentId>`. */
  contentId?: string;
};

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: EmailAttachment[];
  /** Same key → the provider sends at most once (safe for job retries). */
  idempotencyKey?: string;
};

/** Swappable email transport. */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export function createResendEmailSender(options: { apiKey: string; from: string }): EmailSender {
  const resend = new Resend(options.apiKey);
  return {
    async send(message) {
      const { error } = await resend.emails.send(
        {
          from: options.from,
          to: message.to,
          subject: message.subject,
          html: message.html,
          text: message.text,
          attachments: message.attachments?.map((attachment) => ({
            filename: attachment.filename,
            content: attachment.content,
            contentId: attachment.contentId,
          })),
        },
        message.idempotencyKey ? { idempotencyKey: message.idempotencyKey } : undefined,
      );
      if (error) throw new Error(`Resend rejected email: ${error.name}: ${error.message}`);
    },
  };
}

/** Development transport: logs the email instead of sending it (refused in production by env.ts). */
export function createLogEmailSender(logger: Logger): EmailSender {
  return {
    async send(message) {
      logger.info(
        { to: message.to, subject: message.subject, text: message.text },
        "email (not sent: EMAIL_PROVIDER=log)",
      );
    },
  };
}
