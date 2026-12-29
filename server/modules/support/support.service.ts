import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n/config";
import { TooManyRequestsError } from "@/server/core/errors";
import type { Mailer } from "@/server/core/mailer";
import type { RateLimiter } from "@/server/core/rate-limit";
import type { ClientMeta } from "@/server/modules/auth/auth.types";
import { customerConfirmationEmail, supportNotificationEmail } from "./support.emails";
import type { ContactInput } from "./support.types";

/** Who sent the form, when they were signed in. */
type Sender = { id: string; email: string };

export class SupportService {
  constructor(
    private readonly mailer: Mailer,
    private readonly supportInbox: string,
    /** Per IP: how often the form can be submitted. */
    private readonly limiter: RateLimiter,
    /** Per recipient address: how often we send a confirmation to it. */
    private readonly confirmationLimiter: RateLimiter,
  ) {}

  /**
   * Emails the message to the support inbox (replies go to the customer), then
   * sends the customer a confirmation in the page's language. Only the first
   * email has to succeed.
   */
  async sendContactMessage(input: ContactInput, meta: ClientMeta, sender?: Sender, locale: Locale | null = null) {
    const limit = this.limiter.hit(meta.ipAddress ?? input.email);
    if (!limit.allowed) {
      throw new TooManyRequestsError(
        "You’ve sent a few messages already — please wait a little before sending another",
        limit.retryAfterSeconds,
      );
    }

    await this.mailer.send(supportNotificationEmail(input, this.supportInbox, sender?.id));

    // Anyone can type any address into the form, so cap confirmations per
    // address and only echo the message back to a signed-in owner of it.
    if (!this.confirmationLimiter.hit(input.email).allowed) return;
    const ownsAddress = sender?.email === input.email;
    try {
      await this.mailer.send(await customerConfirmationEmail(input, this.supportInbox, ownsAddress, locale ?? DEFAULT_LOCALE));
    } catch (err) {
      console.error("Contact confirmation email failed:", (err as Error).message);
    }
  }
}
