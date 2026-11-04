import { TooManyRequestsError } from "@/server/core/errors";
import type { Mailer } from "@/server/core/mailer";
import type { RateLimiter } from "@/server/core/rate-limit";
import type { ClientMeta } from "@/server/modules/auth/auth.types";
import { SUPPORT_TOPIC_LABELS, type ContactInput } from "./support.types";

export class SupportService {
  constructor(
    private readonly mailer: Mailer,
    private readonly supportEmail: string,
    private readonly limiter: RateLimiter,
  ) {}

  /** Forwards a contact-form message to the support inbox; replies go to the sender. */
  async sendContactMessage(input: ContactInput, meta: ClientMeta, userId?: string) {
    const limit = this.limiter.hit(meta.ipAddress ?? input.email);
    if (!limit.allowed) {
      throw new TooManyRequestsError(
        "You’ve sent a few messages already — please wait a little before sending another",
        limit.retryAfterSeconds,
      );
    }

    const topic = SUPPORT_TOPIC_LABELS[input.topic];
    const order = input.orderNumber ? ` · ${input.orderNumber}` : "";
    await this.mailer.send({
      to: this.supportEmail,
      replyTo: input.email,
      subject: `[Support] ${topic}${order} — ${input.name}`,
      text: [
        `From: ${input.name} <${input.email}>`,
        `Topic: ${topic}`,
        `Order: ${input.orderNumber ?? "—"}`,
        `Account: ${userId ?? "not signed in"}`,
        "",
        input.message,
      ].join("\n"),
    });
  }
}
