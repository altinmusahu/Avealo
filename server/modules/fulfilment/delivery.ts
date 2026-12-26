import "server-only";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { FulfilmentKind, FulfilmentState } from "@/lib/generated/prisma/enums";
import { dataLabel, planLabel } from "@/lib/admin/labels";
import { SITE_URL } from "@/lib/site";
import type { Mailer } from "@/server/core/mailer";
import { planSummarySelect } from "@/server/modules/admin/admin.shared";
import { delayEmail, esimDetailsEmail, lowDataEmail, topUpEmail } from "@/server/modules/admin/orders.emails";
import { invoiceAttachmentFor } from "@/server/modules/orders/invoice";
import type { Alerts } from "./alerts";
import { BUYABLE_ORDER } from "./queue";

const MINUTE = 60 * 1000;
/** After this long without an eSIM, the customer hears from us. */
const DELAY_NOTICE_MS = 15 * MINUTE;
const MAX_EMAIL_ATTEMPTS = 30;

/**
 * Sends the emails that follow a purchase. It only ever reads fulfilments and
 * marks emails as sent, so a mail problem can't lead to another purchase.
 */
export class DeliveryMailer {
  constructor(
    private readonly db: PrismaClient,
    private readonly mailer: Mailer,
    private readonly alerts: Alerts,
  ) {}

  /** Emails deliveries that haven't been emailed yet; a failure is tried again later, less and less often. */
  async sendDue(limit = 10) {
    const due = await this.db.fulfilment.findMany({
      where: {
        status: FulfilmentState.FULFILLED,
        emailSentAt: null,
        emailNextAt: { lte: new Date() },
        emailAttempts: { lt: MAX_EMAIL_ATTEMPTS },
      },
      orderBy: { emailNextAt: "asc" },
      take: limit,
      select: { id: true, emailAttempts: true, orderItem: { select: { order: { select: { orderNumber: true } } } } },
    });
    for (const { id, emailAttempts, orderItem } of due) {
      const wait = Math.min(6 * 60 * MINUTE, 2 * MINUTE * 2 ** emailAttempts);
      const { count } = await this.db.fulfilment.updateMany({
        where: { id, emailSentAt: null, emailAttempts },
        data: { emailAttempts: { increment: 1 }, emailNextAt: new Date(Date.now() + wait) },
      });
      if (count === 0) continue;
      try {
        await this.send(id);
        await this.db.fulfilment.update({ where: { id }, data: { emailSentAt: new Date() } });
      } catch (error) {
        console.error(`[email] ${orderItem.order.orderNumber}: ${(error as Error).message}`);
        if (emailAttempts + 1 === 4) {
          await this.alerts.raise(
            `email:${id}`,
            `${orderItem.order.orderNumber}: the delivery email keeps failing`,
            "The eSIM was delivered but the customer hasn’t received the email. It’s retried automatically; check the address and Resend.",
          );
        }
      }
    }
  }

  private async send(fulfilmentId: string) {
    const { kind, orderItem } = await this.db.fulfilment.findUniqueOrThrow({
      where: { id: fulfilmentId },
      select: {
        kind: true,
        orderItem: {
          select: {
            plan: { select: planSummarySelect },
            order: { select: { id: true, email: true, orderNumber: true } },
            esim: { select: { iccid: true, lpaString: true, phoneNumber: true } },
          },
        },
      },
    });
    const { order, esim, plan } = orderItem;
    const invoice = await invoiceAttachmentFor(this.db, order.id);
    if (kind === FulfilmentKind.TOP_UP) {
      await this.mailer.send(topUpEmail(order.email, order.orderNumber, dataLabel(plan.dataMb), invoice));
    } else if (esim) {
      await this.mailer.send(await esimDetailsEmail(order.email, order.orderNumber, [{ label: planLabel(plan), ...esim }], invoice));
    }
  }

  /** One "it's taking longer" email per delayed purchase, whatever the reason. */
  async notifyDelays() {
    const late = await this.db.fulfilment.findMany({
      where: {
        status: { notIn: [FulfilmentState.FULFILLED, FulfilmentState.FAILED, FulfilmentState.REFUNDED] },
        delayEmailAt: null,
        createdAt: { lt: new Date(Date.now() - DELAY_NOTICE_MS) },
        orderItem: { order: { status: { in: BUYABLE_ORDER } } },
      },
      take: 20,
      select: { id: true, orderItem: { select: { order: { select: { email: true, orderNumber: true } } } } },
    });
    for (const { id, orderItem } of late) {
      const { count } = await this.db.fulfilment.updateMany({ where: { id, delayEmailAt: null }, data: { delayEmailAt: new Date() } });
      if (count === 0) continue;
      await this.mailer.send(delayEmail(orderItem.order.email, orderItem.order.orderNumber)).catch(async (error: Error) => {
        console.error(`[email] ${orderItem.order.orderNumber}: ${error.message}`);
        await this.db.fulfilment.update({ where: { id }, data: { delayEmailAt: null } });
      });
    }
  }

  async sendLowData(esimId: string, remainingMb: number) {
    const esim = await this.db.esim.findUniqueOrThrow({
      where: { id: esimId },
      select: { userId: true, orderItem: { select: { plan: { select: planSummarySelect }, order: { select: { email: true } } } }, user: { select: { email: true } } },
    });
    await this.mailer.send(
      lowDataEmail(
        esim.user?.email ?? esim.orderItem.order.email,
        planLabel(esim.orderItem.plan),
        Math.max(1, Math.round(remainingMb)),
        // Topping up needs an account, so only account holders get the link.
        esim.userId ? `${SITE_URL}/account/esims/${esimId}/` : null,
      ),
    );
  }
}
