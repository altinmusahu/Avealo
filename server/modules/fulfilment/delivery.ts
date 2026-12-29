import "server-only";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { FulfilmentKind, FulfilmentState } from "@/lib/generated/prisma/enums";
import { loadMessages } from "@/lib/i18n/messages";
import { units } from "@/lib/i18n/units";
import type { Mailer } from "@/server/core/mailer";
import { planSummarySelect } from "@/server/modules/admin/admin.shared";
import { delayEmail, esimDetailsEmail, lowDataEmail, topUpEmail } from "@/server/modules/admin/orders.emails";
import { planNames } from "@/server/modules/catalogue/plan-names";
import { invoiceAttachmentFor } from "@/server/modules/orders/invoice";
import { languageFor } from "@/server/modules/users/language";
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
            order: { select: { id: true, email: true, orderNumber: true, user: { select: { locale: true } } } },
            esim: { select: { iccid: true, lpaString: true, phoneNumber: true } },
          },
        },
      },
    });
    const { order, esim, plan } = orderItem;
    const [invoice, locale] = await Promise.all([invoiceAttachmentFor(this.db, order.id), languageFor(this.db, order.id, order.user)]);
    if (kind === FulfilmentKind.TOP_UP) {
      const data = units(locale, (await loadMessages(locale)).units).megabytes(plan.dataMb);
      await this.mailer.send(await topUpEmail(order.email, order.orderNumber, data, locale, invoice));
    } else if (esim) {
      const { label } = await planNames(locale);
      await this.mailer.send(await esimDetailsEmail(order.email, order.orderNumber, [{ label: label(plan), ...esim }], locale, invoice));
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
      select: {
        id: true,
        orderItem: { select: { order: { select: { id: true, email: true, orderNumber: true, user: { select: { locale: true } } } } } },
      },
    });
    for (const { id, orderItem } of late) {
      const { count } = await this.db.fulfilment.updateMany({ where: { id, delayEmailAt: null }, data: { delayEmailAt: new Date() } });
      if (count === 0) continue;
      const { order } = orderItem;
      try {
        await this.mailer.send(await delayEmail(order.email, order.orderNumber, await languageFor(this.db, order.id, order.user)));
      } catch (error) {
        console.error(`[email] ${order.orderNumber}: ${(error as Error).message}`);
        await this.db.fulfilment.update({ where: { id }, data: { delayEmailAt: null } });
      }
    }
  }

  async sendLowData(esimId: string, remainingMb: number) {
    const esim = await this.db.esim.findUniqueOrThrow({
      where: { id: esimId },
      select: {
        userId: true,
        orderItem: { select: { plan: { select: planSummarySelect }, order: { select: { id: true, email: true } } } },
        user: { select: { email: true, locale: true } },
      },
    });
    const { order, plan } = esim.orderItem;
    const locale = await languageFor(this.db, order.id, esim.user);
    const [{ label }, { units: texts }] = await Promise.all([planNames(locale), loadMessages(locale)]);
    await this.mailer.send(
      await lowDataEmail(
        esim.user?.email ?? order.email,
        label(plan),
        units(locale, texts).megabytes(Math.max(1, Math.round(remainingMb))),
        locale,
        esim.userId ? esimId : null,
      ),
    );
  }
}
