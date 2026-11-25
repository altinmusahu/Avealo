import "server-only";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import {
  Currency,
  EsimStatus,
  FulfilmentStatus,
  OrderItemType,
  OrderSource,
  OrderStatus,
  PaymentStatus,
  PlanCoverage,
  PlanTier,
} from "@/lib/generated/prisma/enums";
import { planLabel } from "@/lib/admin/labels";
import type { CatalogueEntry } from "@/lib/catalogue";
import { AppError, ConflictError, NotFoundError, ValidationError } from "@/server/core/errors";
import type { Mailer } from "@/server/core/mailer";
import type { StripeCheckoutSession, StripeGateway } from "@/server/core/stripe";
import { planSummarySelect } from "@/server/modules/admin/admin.shared";
import { esimDetailsEmail } from "@/server/modules/admin/orders.emails";
import type { AuthSession } from "@/server/modules/auth/auth.types";
import { ProviderError, type MegaEsimClient, type ProviderOrder, type ProviderPlan } from "./megaesim.client";
import { invoiceAttachmentFor } from "./invoice";
import { createWithOrderNumber } from "./order-number";

const PROVIDER_SLUG = "megaesim";
/** We sell at MegaEsim's live retail price, which is quoted in US dollars. */
const CURRENCY = Currency.USD;
/** A PROCESSING item untouched this long lost its worker mid-order; it's safe to re-send (same partner_ref). */
const STALE_PROCESSING_MS = 2 * 60 * 1000;

export type CheckoutPlan = ProviderPlan & { priceMinor: number };

export type CheckoutResult =
  | { state: "unpaid"; orderId: string }
  | { state: "paid"; orderId: string };

/** "AV-10001-ckx3…": unique per item, so each eSIM is ordered (and charged) exactly once. */
const partnerRef = (orderNumber: string, itemId: string) => `${orderNumber}-${itemId}`;
const itemIdFromRef = (ref: string) => ref.slice(ref.lastIndexOf("-") + 1);
const toMinor = (amount: number) => Math.round(amount * 100);

function tierFor(validityDays: number) {
  return validityDays <= 7 ? PlanTier.WEEKEND : validityDays <= 15 ? PlanTier.EXPLORER : PlanTier.NOMAD;
}

/**
 * Customer checkout, from "Buy eSIM now" to an installed-ready eSIM:
 *
 *   startCheckout     order PENDING → Stripe Checkout page
 *   confirmPayment    Stripe says paid → order PAID, payment recorded
 *   fulfil            one MegaEsim order per eSIM → Esim row, order FULFILLED, email
 *   syncOrder         finishes eSIMs MegaEsim allocated slowly
 *
 * Every step is idempotent: the Stripe webhook, the success page and the
 * MegaEsim webhook can all run them, in any order, any number of times.
 */
export class CheckoutService {
  constructor(
    private readonly db: PrismaClient,
    private readonly stripe: StripeGateway,
    private readonly provider: MegaEsimClient,
    private readonly mailer: Mailer,
  ) {}

  get available() {
    return this.provider.configured && (this.stripe.configured || this.paymentFreeTest);
  }

  get testMode() {
    return this.provider.mode === "test";
  }

  /**
   * No payment provider yet and a MegaEsim test key: orders skip payment and go
   * straight to the MegaEsim sandbox, which is free and issues test eSIMs that
   * don't install. Never active with a live key, and off in production unless
   * ALLOW_TEST_CHECKOUT=true.
   */
  get paymentFreeTest() {
    return (
      this.provider.configured &&
      this.provider.mode === "test" &&
      !this.stripe.configured &&
      (process.env.NODE_ENV !== "production" || process.env.ALLOW_TEST_CHECKOUT === "true")
    );
  }

  /** The plan with its live price, for the checkout page. */
  async quote(planId: string): Promise<CheckoutPlan> {
    const plan = await this.provider.getPlan(planId);
    return { ...plan, priceMinor: toMinor(plan.retail_price) };
  }

  /** Creates the pending order and returns the Stripe Checkout URL to send the customer to. */
  async startCheckout(
    user: AuthSession["user"],
    input: { entry: CatalogueEntry; planId: string; acceptTerms: boolean },
    origin: string,
  ) {
    if (!this.available) throw new AppError(503, "CHECKOUT_UNAVAILABLE", "Checkout isn’t available right now");

    const plan = await this.quote(input.planId);
    if (plan.plan_kind === "number" && !input.acceptTerms) {
      throw new ValidationError("Please accept the plan terms", { fieldErrors: { acceptTerms: ["Required"] } });
    }
    const planRowId = await this.savePlan(input.entry, plan);

    const order = await createWithOrderNumber(this.db, (orderNumber) =>
      this.db.order.create({
        data: {
          orderNumber,
          userId: user.id,
          email: user.email,
          currency: CURRENCY,
          totalMinor: plan.priceMinor,
          source: OrderSource.WEB,
          items: { create: { planId: planRowId, type: OrderItemType.NEW_ESIM, unitPriceMinor: plan.priceMinor } },
        },
        select: { id: true, orderNumber: true },
      }),
    );

    if (this.paymentFreeTest) {
      // Test checkout: nothing to pay, so the order is paid as soon as it exists.
      await this.db.order.update({ where: { id: order.id }, data: { status: OrderStatus.PAID } });
      await this.fulfil(order.id);
      return { url: `${origin}/checkout/success/?order=${encodeURIComponent(order.id)}`, orderNumber: order.orderNumber };
    }

    const session = await this.stripe.createCheckoutSession({
      orderId: order.id,
      orderNumber: order.orderNumber,
      email: user.email,
      currency: CURRENCY,
      lineItem: {
        name: `${input.entry.name} eSIM · ${plan.name}`,
        description: `Avealo order ${order.orderNumber}. Data only, activates when it first connects.`,
        amountMinor: plan.priceMinor,
      },
      successUrl: `${origin}/checkout/success/?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/checkout/?${new URLSearchParams({ plan: input.planId, from: input.entry.slug, cancelled: "1" })}`,
    });
    if (!session.url) throw new AppError(502, "CHECKOUT_UNAVAILABLE", "Stripe didn’t return a checkout page");
    return { url: session.url, orderNumber: order.orderNumber };
  }

  /**
   * Reads the Checkout Session from Stripe (never trusting the browser) and,
   * once it's paid, records the payment and delivers the eSIM.
   */
  async confirmPayment(sessionId: string): Promise<CheckoutResult> {
    const session = await this.stripe.retrieveCheckoutSession(sessionId);
    const orderId = session.client_reference_id ?? session.metadata?.orderId;
    if (!orderId) throw new NotFoundError("Order");
    const order = await this.db.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, totalMinor: true, currency: true },
    });
    if (!order) throw new NotFoundError("Order");

    if (session.payment_status !== "paid") {
      if (session.status === "expired") await this.expire(order.id);
      return { state: "unpaid", orderId: order.id };
    }
    if (session.amount_total !== order.totalMinor || session.currency?.toUpperCase() !== order.currency) {
      // Never deliver against a payment that doesn't match what the order costs.
      console.error(`Checkout ${session.id} paid ${session.amount_total} ${session.currency} for order ${order.id}`);
      throw new ConflictError("The payment doesn’t match this order. Our team has been notified.");
    }

    await this.recordPayment(order.id, session);
    await this.fulfil(order.id);
    return { state: "paid", orderId: order.id };
  }

  /** An abandoned Checkout Session: the pending order is cancelled. */
  async expire(orderId: string) {
    await this.db.order.updateMany({ where: { id: orderId, status: OrderStatus.PENDING }, data: { status: OrderStatus.CANCELLED } });
  }

  /** Orders one eSIM from MegaEsim for every pending item of a paid order. */
  async fulfil(orderId: string) {
    const order = await this.db.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        orderNumber: true,
        email: true,
        status: true,
        items: {
          where: { type: OrderItemType.NEW_ESIM, status: FulfilmentStatus.PENDING },
          select: { id: true, plan: { select: { providerPackageCode: true } } },
        },
      },
    });
    if (!order || (order.status !== OrderStatus.PAID && order.status !== OrderStatus.PARTIALLY_FULFILLED)) return;

    for (const item of order.items) {
      // Claim the item, so a webhook and the success page running at once can't both order it.
      const { count } = await this.db.orderItem.updateMany({
        where: { id: item.id, status: FulfilmentStatus.PENDING },
        data: { status: FulfilmentStatus.PROCESSING, attempts: { increment: 1 } },
      });
      if (count === 0) continue;

      try {
        const planId = item.plan.providerPackageCode;
        const plan = await this.provider.getPlan(planId).catch(() => null);
        const providerOrder = await this.provider.createOrder({
          planId,
          partnerRef: partnerRef(order.orderNumber, item.id),
          email: order.email,
          // Number plans can only be bought after the customer accepted their terms at checkout.
          acceptNumberTerms: plan?.plan_kind === "number",
        });
        await this.applyProviderOrder(item.id, providerOrder);
      } catch (error) {
        console.error(`Fulfilment of ${order.orderNumber} item ${item.id} failed:`, error);
        // MegaEsim answered with an error (plan gone, wallet empty…): fail it, for an admin to refund or retry.
        // No answer at all (timeout, network): the order may have gone through, so the item stays
        // PROCESSING and syncOrder looks it up by partner_ref, or re-sends it once stale.
        if (error instanceof ProviderError && error.providerCode !== null) {
          await this.db.orderItem.update({ where: { id: item.id }, data: { status: FulfilmentStatus.FAILED } });
        }
      }
    }
    await this.settleOrder(order.id);
  }

  /**
   * Re-checks items still being allocated, and re-sends items whose worker
   * died before MegaEsim answered (the partner_ref makes that safe).
   */
  async syncOrder(orderId: string) {
    const items = await this.db.orderItem.findMany({
      where: { orderId, status: FulfilmentStatus.PROCESSING },
      select: { id: true, updatedAt: true, order: { select: { orderNumber: true } } },
    });
    for (const item of items) {
      const found = await this.provider.findOrder(partnerRef(item.order.orderNumber, item.id)).catch((error) => {
        console.error(error);
        return undefined;
      });
      if (found) {
        await this.applyProviderOrder(item.id, found);
      } else if (found === null && Date.now() - item.updatedAt.getTime() > STALE_PROCESSING_MS) {
        await this.db.orderItem.updateMany({
          where: { id: item.id, status: FulfilmentStatus.PROCESSING },
          data: { status: FulfilmentStatus.PENDING },
        });
      }
    }
    await this.fulfil(orderId);
    await this.settleOrder(orderId);
  }

  /** From a MegaEsim webhook: the order behind a partner_ref changed. */
  async syncByPartnerRef(ref: string) {
    const item = await this.db.orderItem.findUnique({ where: { id: itemIdFromRef(ref) }, select: { orderId: true } });
    if (item) await this.syncOrder(item.orderId);
  }

  /** From a MegaEsim webhook: an eSIM's lifecycle moved on (installed, active, used up…). */
  async updateEsimStatus(iccid: string, status: EsimStatus, usage?: { totalBytes: number; usedBytes: number }) {
    await this.db.esim.updateMany({
      where: { iccid },
      data: {
        status,
        ...(usage ? { dataUsedMb: Math.round(usage.usedBytes / 1024 / 1024) } : {}),
      },
    });
  }

  // ─── Internals ───────────────────────────────────────────────────────────

  private async recordPayment(orderId: string, session: StripeCheckoutSession) {
    const paymentIntentId = session.payment_intent ?? `checkout:${session.id}`;
    await this.db.$transaction([
      this.db.payment.upsert({
        where: { stripePaymentIntentId: paymentIntentId },
        create: { orderId, stripePaymentIntentId: paymentIntentId, status: PaymentStatus.SUCCEEDED, amountMinor: session.amount_total ?? 0 },
        update: { status: PaymentStatus.SUCCEEDED },
      }),
      // A cancelled (expired) order that still got paid is revived: the customer paid, so they get the eSIM.
      this.db.order.updateMany({
        where: { id: orderId, status: { in: [OrderStatus.PENDING, OrderStatus.CANCELLED] } },
        data: { status: OrderStatus.PAID },
      }),
    ]);
  }

  /** Saves what MegaEsim returned for one item: the eSIM, or that it's still coming, or that it failed. */
  private async applyProviderOrder(itemId: string, providerOrder: ProviderOrder) {
    const item = await this.db.orderItem.findUnique({
      where: { id: itemId },
      select: {
        id: true,
        status: true,
        esim: { select: { id: true } },
        plan: { select: { dataMb: true, providerId: true } },
        order: { select: { userId: true } },
      },
    });
    if (!item || item.esim) return;

    const esim = providerOrder.esims[0];
    const failed =
      providerOrder.status === "provisioning_failed" ||
      providerOrder.status === "refunded" ||
      esim?.status === "refunded" ||
      esim?.status === "revoked";
    if (failed) {
      await this.db.orderItem.update({ where: { id: itemId }, data: { status: FulfilmentStatus.FAILED } });
      return;
    }
    if (!esim?.iccid || !esim.lpa) return; // Still being allocated; esim.ready or syncOrder finishes it.

    await this.db.$transaction([
      this.db.esim.upsert({
        where: { orderItemId: itemId },
        create: {
          orderItemId: itemId,
          userId: item.order.userId,
          providerId: item.plan.providerId,
          iccid: esim.iccid,
          lpaString: esim.lpa,
          status: EsimStatus.READY,
          dataTotalMb: item.plan.dataMb,
        },
        update: {},
      }),
      this.db.orderItem.update({ where: { id: itemId }, data: { status: FulfilmentStatus.FULFILLED } }),
    ]);
  }

  /** Rolls item states up to the order, and emails the eSIMs (with the invoice) the moment the order is complete. */
  private async settleOrder(orderId: string) {
    const order = await this.db.order.findUnique({
      where: { id: orderId },
      select: {
        status: true,
        orderNumber: true,
        email: true,
        items: {
          select: {
            status: true,
            plan: { select: planSummarySelect },
            esim: { select: { iccid: true, lpaString: true } },
          },
        },
      },
    });
    if (!order || (order.status !== OrderStatus.PAID && order.status !== OrderStatus.PARTIALLY_FULFILLED)) return;
    const statuses = order.items.map((item) => item.status);
    if (statuses.some((status) => status === FulfilmentStatus.PENDING || status === FulfilmentStatus.PROCESSING)) return;

    const fulfilled = statuses.filter((status) => status === FulfilmentStatus.FULFILLED).length;
    const next =
      fulfilled === statuses.length
        ? OrderStatus.FULFILLED
        : fulfilled > 0
          ? OrderStatus.PARTIALLY_FULFILLED
          : OrderStatus.FAILED;
    if (next === order.status) return;
    const { count } = await this.db.order.updateMany({ where: { id: orderId, status: order.status }, data: { status: next } });
    if (count === 0 || fulfilled === 0) return;

    const esims = order.items.flatMap((item) =>
      item.esim ? [{ label: planLabel(item.plan), iccid: item.esim.iccid, lpaString: item.esim.lpaString }] : [],
    );
    const invoice = await invoiceAttachmentFor(this.db, orderId);
    await this.mailer.send(esimDetailsEmail(order.email, order.orderNumber, esims, invoice)).catch((error) => {
      // The eSIM is in their account either way; a failed email mustn't undo the order.
      console.error(`eSIM email for ${order.orderNumber} failed:`, error);
    });
  }

  /** Mirrors the MegaEsim plan into our catalogue tables, so orders keep their plan after it changes upstream. */
  private async savePlan(entry: CatalogueEntry, plan: CheckoutPlan) {
    const provider = await this.db.provider.upsert({
      where: { slug: PROVIDER_SLUG },
      create: { slug: PROVIDER_SLUG, name: "MegaEsim" },
      update: {},
      select: { id: true },
    });
    const coverage =
      plan.plan_id.startsWith("P") ? PlanCoverage.COUNTRY : entry.kind === "global" ? PlanCoverage.GLOBAL : PlanCoverage.REGIONAL;
    const details = {
      tier: tierFor(plan.validity_days),
      coverage,
      dataMb: plan.is_unlimited || plan.data_gb === null ? null : Math.round(plan.data_gb * 1024),
      validityDays: plan.validity_days,
      costMinor: toMinor(plan.your_price ?? plan.retail_price),
      archivedAt: null,
    };
    const saved = await this.db.plan.upsert({
      where: { providerId_providerPackageCode: { providerId: provider.id, providerPackageCode: plan.plan_id } },
      create: { ...details, slug: `megaesim-${plan.plan_id.toLowerCase()}`, providerId: provider.id, providerPackageCode: plan.plan_id },
      update: details,
      select: { id: true },
    });
    await this.db.planPrice.upsert({
      where: { planId_currency: { planId: saved.id, currency: CURRENCY } },
      create: { planId: saved.id, currency: CURRENCY, amountMinor: plan.priceMinor },
      update: { amountMinor: plan.priceMinor },
    });

    // Link the country, so orders and eSIMs read "Germany · …" everywhere.
    if (coverage === PlanCoverage.COUNTRY && /^[A-Z]{2}$/.test(entry.code)) {
      const country = await this.db.country
        .upsert({
          where: { isoCode: entry.code },
          create: { isoCode: entry.code, slug: entry.slug, name: entry.name, airportCode: entry.heroCode },
          update: {},
          select: { id: true },
        })
        .catch(() => null); // A slug clash with another country only costs us the label.
      if (country) {
        await this.db.planCountry.upsert({
          where: { planId_countryId: { planId: saved.id, countryId: country.id } },
          create: { planId: saved.id, countryId: country.id },
          update: {},
        });
      }
    }
    return saved.id;
  }
}
