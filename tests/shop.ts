import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import type { FulfilmentState } from "@/lib/generated/prisma/enums";
import type { MailMessage } from "@/server/core/mailer";
import type { PayseraGateway } from "@/server/core/paysera";
import type { PayseraClassicGateway } from "@/server/core/paysera-classic";
import { Alerts } from "@/server/modules/fulfilment/alerts";
import { DeliveryMailer } from "@/server/modules/fulfilment/delivery";
import { FulfilmentEngine } from "@/server/modules/fulfilment/engine";
import { CheckoutService } from "@/server/modules/orders/checkout.service";
import { FakeKeepgo } from "./fake-keepgo";

export { db };
export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;

export async function emptyDatabase() {
  const tables = await db.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tables.map(({ tablename }) => `"${tablename}"`).join(", ")} CASCADE`);
}

/** Everything around one test: a fake Keepgo, a mailbox, a clock that can be moved, and one plan for sale. */
export async function openShop() {
  await emptyDatabase();
  const keepgo = new FakeKeepgo();
  const mails: MailMessage[] = [];
  const mailer = {
    failing: false,
    async send(message: MailMessage) {
      if (this.failing) throw new Error("mail is down");
      mails.push(message);
    },
  };
  let offset = 0;
  const now = () => Date.now() + offset;
  const alerts = new Alerts(db, mailer, "team@avealo.test");
  const worker = () => new FulfilmentEngine(db, keepgo.client, alerts, now);
  const paysera = {
    configured: true,
    getOrder: async () => ({ status: "paid", amount_paid: 120, tip_amount: 0, currency: "USD" }),
    listPayments: async (ref: string) => [{ id: `pay-${ref}`, status: "settled", amount: 120 }],
  } as unknown as PayseraGateway;
  const checkout = new CheckoutService(db, paysera, { configured: false } as PayseraClassicGateway, keepgo.client);

  await db.provider.create({ data: { id: "keepgo", slug: "keepgo", name: "Keepgo" } });
  await db.bundle.create({
    data: { id: 1, name: "Testland", bundleType: "Travel", isEsim: true, countryCodes: ["DE"], networks: {}, syncedAt: new Date() },
  });
  const plan = await db.plan.create({
    data: {
      slug: "esim-1-1024mb-7d",
      tier: "WEEKEND",
      coverage: "COUNTRY",
      dataMb: 1024,
      supplierMb: 1024,
      validityDays: 7,
      providerId: "keepgo",
      providerPackageCode: "1-1024mb-7d",
      bundleId: 1,
      costMinor: 100,
      prices: { create: { currency: "USD", amountMinor: 120 } },
    },
  });

  let orders = 10_000;
  return {
    keepgo,
    mails,
    mailer,
    alerts,
    checkout,
    plan,
    worker,
    engine: worker(),
    delivery: new DeliveryMailer(db, mailer, alerts),
    /** Moves the engine's clock on. Keepgo's records keep their real times. */
    wait(ms: number) {
      offset += ms;
    },
    user: (email: string) => db.user.create({ data: { email, emailVerified: true } }),
    pendingOrder(data: { userId?: string; planId?: string; targetEsimId?: string } = {}) {
      return db.order.create({
        data: {
          orderNumber: `AV-${++orders}`,
          email: "buyer@avealo.test",
          userId: data.userId,
          currency: "USD",
          totalMinor: 120,
          paymentRef: `ref-${randomUUID()}`,
          items: {
            create: {
              planId: data.planId ?? plan.id,
              unitPriceMinor: 120,
              costMinor: 100,
              type: data.targetEsimId ? "TOP_UP" : "NEW_ESIM",
              targetEsimId: data.targetEsimId,
            },
          },
        },
      });
    },
    async paidOrder(data: Parameters<typeof this.pendingOrder>[0] = {}) {
      const order = await this.pendingOrder(data);
      await checkout.confirmPayment(order.id);
      return order;
    },
    purchase: (orderId: string) => db.fulfilment.findFirstOrThrow({ where: { orderItem: { orderId } } }),
    async status(orderId: string): Promise<FulfilmentState> {
      return (await this.purchase(orderId)).status;
    },
  };
}
export type Shop = Awaited<ReturnType<typeof openShop>>;
