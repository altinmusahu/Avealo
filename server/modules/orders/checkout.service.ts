import "server-only";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { OrderItemType, OrderSource, OrderStatus, PaymentStatus } from "@/lib/generated/prisma/enums";
import type { Locale } from "@/lib/i18n/config";
import { AppError, ConflictError, NotFoundError } from "@/server/core/errors";
import {
  CARD_METHOD_KEY,
  PaymentGatewayError,
  PAYSERA_RECEIVED,
  type PayseraGateway,
  type PayseraMethod,
  type PayseraPayment,
} from "@/server/core/paysera";
import { CLASSIC_LANG, CLASSIC_PAID, type ClassicCallback, type PayseraClassicGateway } from "@/server/core/paysera-classic";
import { findPlan, onSaleWhere } from "@/server/modules/catalogue/catalogue";
import { SHOP_CURRENCY as CURRENCY } from "@/server/modules/catalogue/import";
import { enqueuePaidOrder } from "@/server/modules/fulfilment/queue";
import type { KeepgoClient } from "@/server/modules/keepgo/client";
import { rememberLanguage } from "@/server/modules/users/language";
import { createWithOrderNumber } from "./order-number";

/** What is being bought, priced by the server: a new eSIM, or more data for one the customer has. */
export type CheckoutProduct = {
  planId: string;
  type: OrderItemType;
  targetEsimId?: string;
  priceMinor: number;
  /** What Keepgo charges us; kept on the order, never shown to customers. */
  costMinor: number;
  /** For the payment page, e.g. "Italy eSIM · 5 GB, 30 days" */
  title: string;
  /** Where "cancel" on the payment page leads, relative to the site. */
  cancelPath: string;
};

/** Without a sign of life from the worker for this long, nothing new is sold. */
const WORKER_SILENCE_MS = 30 * 60 * 1000;

/** paid: delivering or delivered. pending: Paysera hasn't confirmed the payment yet. unpaid: abandoned or cancelled. */
export type CheckoutResult = { state: "paid" | "pending" | "unpaid"; orderId: string };

/** How long a Paysera payment page stays open, so a price can't go stale. */
const PAYMENT_LINK_LIFETIME_SECONDS = 30 * 60;
/** How long we trust Paysera's list of payment methods before asking again. */
const METHODS_TTL_MS = 10 * 60 * 1000;

/**
 * "card": Paysera's card form. In the Payment Window on our own page when the
 * Classic project is set up, otherwise straight to the card form on Paysera's
 * page. "other": Paysera's page with every method (Apple Pay, Google Pay, banks…).
 */
export type PayMethod = "card" | "other";

/** Where to send the customer: Paysera's page (`url`), or the card window opened on our page (`window`). */
export type CheckoutStart =
  | { url: string; orderNumber: string }
  | { window: { data: string; sign: string }; successUrl: string; orderNumber: string };

/**
 * Customer checkout, from "Buy eSIM now" to an installed-ready eSIM:
 *
 *   startCheckout     order PENDING → Paysera order + hosted payment page
 *   confirmPayment    Paysera says paid → order PAID, payment recorded, eSIM queued
 *
 * Buying the eSIM isn't done here: marking an order paid also queues it, in the
 * same transaction, and the worker takes it from there (modules/fulfilment).
 * Every step is idempotent: the Paysera webhook, the success page and the
 * worker's payment check can all run them, in any order, any number of times.
 */
export class CheckoutService {
  private cardMethodCache: { at: number; method: PayseraMethod | null } | null = null;

  constructor(
    private readonly db: PrismaClient,
    private readonly paysera: PayseraGateway,
    private readonly classic: PayseraClassicGateway,
    private readonly keepgo: KeepgoClient,
  ) {}

  /**
   * Whether we can take money right now: a way to pay, buying from Keepgo
   * switched on, and a worker that is alive to deliver.
   */
  async available() {
    if (!this.keepgo.purchasesEnabled || !(this.paysera.configured || this.classic.configured)) return false;
    const heartbeat = await this.db.workerState.findUnique({ where: { key: "heartbeat" }, select: { lastRunAt: true } });
    return Boolean(heartbeat?.lastRunAt && Date.now() - heartbeat.lastRunAt.getTime() < WORKER_SILENCE_MS);
  }

  /**
   * Paysera's card method, once card payments are enabled for the project
   * (until then Paysera doesn't list it). Cached for a few minutes.
   */
  private async cardMethod(): Promise<PayseraMethod | null> {
    if (!this.paysera.configured) return null;
    if (this.cardMethodCache && Date.now() - this.cardMethodCache.at < METHODS_TTL_MS) return this.cardMethodCache.method;
    // A small sample amount: we only want to know whether cards exist for the currency.
    const methods = await this.paysera.listMethods(1000, CURRENCY);
    const method = methods.find((m) => m.key === CARD_METHOD_KEY) ?? null;
    this.cardMethodCache = { at: Date.now(), method };
    return method;
  }

  /** The card form opens in a window on our page (Paysera Classic's Payment Window). */
  get cardWindow() {
    return this.classic.configured;
  }

  /** Whether the checkout page can offer "Pay by card". Never throws. */
  async cardPaymentsAvailable(amountMinor: number) {
    if (this.cardWindow) return true;
    const method = await this.cardMethod().catch((error) => {
      console.error("Paysera payment methods unavailable:", error);
      return null;
    });
    if (!method) return false;
    return (method.min_amount ?? 0) <= amountMinor && (method.max_amount ?? Infinity) >= amountMinor;
  }

  /** A plan from the catalogue, as `destination` sells it, at the price in the database. */
  async planProduct(destination: string, planSlug: string): Promise<CheckoutProduct> {
    const found = await findPlan(destination, planSlug);
    // The price list alone isn't enough to sell: Keepgo itself must have confirmed the bundle.
    const plan =
      found &&
      (await this.db.plan.findFirst({
        where: { ...onSaleWhere, slug: planSlug, bundle: { ...onSaleWhere.bundle, syncedAt: { not: null } } },
        select: { id: true, costMinor: true, prices: { where: { currency: CURRENCY }, select: { amountMinor: true } } },
      }));
    if (!found || !plan) throw new NotFoundError("Plan");
    return {
      planId: plan.id,
      type: OrderItemType.NEW_ESIM,
      priceMinor: plan.prices[0].amountMinor,
      costMinor: plan.costMinor,
      title: `${found.entry.name} eSIM · ${found.plan.details?.name ?? ""}`,
      cancelPath: `/checkout/?${new URLSearchParams({ plan: planSlug, from: found.entry.slug, cancelled: "1" })}`,
    };
  }

  /**
   * Creates the pending order and returns the Paysera payment page to send the
   * customer to. `buyer.id` is null for guest checkout: the order then only
   * has the email, where the eSIM and invoice are sent.
   */
  async startCheckout(
    buyer: { id: string | null; email: string },
    product: CheckoutProduct,
    origin: string,
    /** The payment page's language: an ISO 639-1 code such as "en" or "de". */
    language = "en",
    payment: { method: PayMethod; country: string | null; shownPriceMinor?: number; locale?: Locale | null } = { method: "other", country: null },
  ): Promise<CheckoutStart> {
    if (!(await this.available())) throw new AppError(503, "CHECKOUT_UNAVAILABLE", "Checkout isn’t available right now");
    if (payment.shownPriceMinor !== undefined && payment.shownPriceMinor !== product.priceMinor) {
      throw new ConflictError("The price has just changed. Reload the page to see the new one.");
    }

    // A signed-out buyer who types the email of a verified Avealo account is that customer: the order goes
    // straight into the account's history. (An unverified account picks it up once it verifies the address.)
    const userId =
      buyer.id ??
      (
        await this.db.user.findFirst({
          where: { email: { equals: buyer.email, mode: "insensitive" }, emailVerified: true },
          select: { id: true },
        })
      )?.id ??
      null;

    const order = await createWithOrderNumber(this.db, (orderNumber) =>
      this.db.order.create({
        data: {
          orderNumber,
          userId,
          email: buyer.email,
          currency: CURRENCY,
          totalMinor: product.priceMinor,
          source: OrderSource.WEB,
          items: {
            create: {
              planId: product.planId,
              type: product.type,
              targetEsimId: product.targetEsimId,
              unitPriceMinor: product.priceMinor,
              costMinor: product.costMinor,
            },
          },
        },
        select: { id: true, orderNumber: true },
      }),
    );

    await rememberLanguage(this.db, order.id, payment.locale);

    const successUrl = `${origin}/checkout/success/?${new URLSearchParams({ order: order.id, key: this.returnKey(order.id) })}`;
    const retryUrl = `${origin}${product.cancelPath}`;

    // Card in the window on our page: hand the browser the signed request; Paysera's callback confirms the payment.
    if ((payment.method === "card" && this.cardWindow) || (!this.paysera.configured && this.classic.configured)) {
      const window = this.classic.windowRequest({
        orderId: order.id,
        amountMinor: product.priceMinor,
        currency: CURRENCY,
        email: buyer.email,
        acceptUrl: successUrl,
        cancelUrl: retryUrl,
        callbackUrl: `${origin}/api/webhooks/paysera-classic/`,
        lang: CLASSIC_LANG[language] ?? "ENG",
        paytext: `Avealo order ${order.orderNumber}: ${product.title}`,
      });
      return { window, successUrl, orderNumber: order.orderNumber };
    }

    try {
      const remote = await this.paysera.createOrder({
        reference: order.orderNumber,
        amountMinor: product.priceMinor,
        currency: CURRENCY,
        successUrl,
        failureUrl: retryUrl,
        callbackUrl: `${origin}/api/webhooks/paysera/`,
      });
      await this.db.order.update({ where: { id: order.id }, data: { paymentRef: remote.order_id } });
      const linkInput = {
        orderId: remote.order_id,
        name: `${product.title} (${order.orderNumber})`,
        amountMinor: product.priceMinor,
        language,
        email: buyer.email,
        lifetimeSeconds: PAYMENT_LINK_LIFETIME_SECONDS,
      };
      const direct = payment.method === "card" ? await this.cardDirect(product.priceMinor, payment.country) : null;
      const link = direct
        ? await this.paysera.createPaymentLink({ ...linkInput, direct }).catch((error) => {
            // Paysera refused the direct card link (cards switched off meanwhile, country not served…):
            // its regular page, with every method, still takes the payment.
            if (!(error instanceof PaymentGatewayError) || error.providerStatus === null || error.providerStatus >= 500) throw error;
            console.warn(`Direct card link refused for ${order.orderNumber}, using Paysera's page:`, error.message);
            return this.paysera.createPaymentLink(linkInput);
          })
        : await this.paysera.createPaymentLink(linkInput);
      await this.db.order.update({ where: { id: order.id }, data: { paymentLinkId: link.link_id } });
      if (!link.payment_URL) throw new AppError(502, "CHECKOUT_UNAVAILABLE", "Paysera didn’t return a payment page");
      return { url: link.payment_URL, orderNumber: order.orderNumber };
    } catch (error) {
      // Nobody can pay this order now: close it, so it doesn't sit in the admin panel as pending.
      await this.expire(order.id);
      throw error;
    }
  }

  /**
   * What a direct card link needs: Paysera's card method and a country it
   * serves. The buyer's country when we know it and cards work there,
   * otherwise any country cards are offered in (cards work from anywhere).
   */
  private async cardDirect(amountMinor: number, country: string | null) {
    if (!(await this.cardPaymentsAvailable(amountMinor))) return null;
    const method = await this.cardMethod();
    if (!method) return null;
    const countries = method.available_countries ?? [];
    const countryCode = country && (countries.length === 0 || countries.includes(country)) ? country : countries[0];
    return countryCode ? { methodKey: method.key, countryCode } : null;
  }

  /** The key in an order's return link, signed with whichever Paysera secret is configured. */
  private returnKey(orderId: string) {
    return this.paysera.configured ? this.paysera.returnKey(orderId) : this.classic.returnKey(orderId);
  }

  /** Whether `key` is the one we put in this order's return link (it proves the visitor came from paying). */
  isReturnKey(orderId: string, key: string) {
    return (
      (this.paysera.configured && this.paysera.checkReturnKey(orderId, key)) ||
      (this.classic.configured && this.classic.checkReturnKey(orderId, key))
    );
  }

  /**
   * From the card window's callback (Paysera Classic, already signature-checked):
   * a paid order is recorded and queued. Returns false for results we don't act on.
   */
  async confirmClassicPayment(callback: ClassicCallback) {
    if (callback.status !== CLASSIC_PAID) return false;
    // We never send test payments to the window, so a test result can't pay for a real order.
    if (callback.test !== "0") return false;
    const order = await this.db.order.findUnique({
      where: { id: callback.orderid },
      select: { id: true, orderNumber: true, totalMinor: true, currency: true },
    });
    if (!order) return false;
    if (Number(callback.amount) !== order.totalMinor || callback.currency !== order.currency) {
      console.error(`Card window paid ${callback.amount} ${callback.currency} for ${order.orderNumber}`);
      throw new ConflictError("The payment doesn’t match this order");
    }
    await this.markPaid(order.id, [{ id: `classic:${callback.requestid ?? order.id}`, amountMinor: order.totalMinor }]);
    return true;
  }

  /**
   * Asks Paysera about the order (never trusting the browser) and, once it's
   * paid in full, records the payment and queues the eSIM.
   */
  async confirmPayment(orderId: string): Promise<CheckoutResult> {
    const order = await this.db.order.findUnique({
      where: { id: orderId },
      select: { id: true, orderNumber: true, status: true, totalMinor: true, currency: true, paymentRef: true },
    });
    if (!order) throw new NotFoundError("Order");

    if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.CANCELLED) {
      return { state: "paid", orderId: order.id };
    }
    if (!order.paymentRef) return { state: order.status === OrderStatus.PENDING ? "pending" : "unpaid", orderId: order.id };

    const remote = await this.paysera.getOrder(order.paymentRef);
    if (remote.status === "paid") {
      const paid = (remote.amount_paid ?? 0) - (remote.tip_amount ?? 0);
      if (remote.currency.toUpperCase() !== order.currency || paid < order.totalMinor) {
        // Never deliver against a payment that doesn't cover what the order costs.
        console.error(`Paysera order ${order.paymentRef} paid ${paid} ${remote.currency} for ${order.orderNumber}`);
        throw new ConflictError("The payment doesn’t match this order. Our team has been notified.");
      }
      const payments = (await this.paysera.listPayments(order.paymentRef)).filter((p) => PAYSERA_RECEIVED.includes(p.status));
      await this.recordPayment(order.id, payments, { ref: order.paymentRef, amountMinor: paid });
      return { state: "paid", orderId: order.id };
    }
    if (remote.status === "canceled" || remote.status === "cancelled" || remote.status === "closed") {
      await this.expire(order.id);
      return { state: "unpaid", orderId: order.id };
    }
    return { state: order.status === OrderStatus.CANCELLED ? "unpaid" : "pending", orderId: order.id };
  }

  /** From a Paysera webhook: re-checks our order behind a Paysera order id (or our order number). */
  async confirmByPaymentRef(ref: { payseraOrderId?: string; orderNumber?: string }) {
    const order = await this.db.order.findFirst({
      where: {
        OR: [
          ...(ref.payseraOrderId ? [{ paymentRef: ref.payseraOrderId }] : []),
          ...(ref.orderNumber ? [{ orderNumber: ref.orderNumber }] : []),
        ],
      },
      select: { id: true },
    });
    if (!order) return false;
    await this.confirmPayment(order.id);
    return true;
  }

  /** An abandoned or failed checkout: the pending order is cancelled. */
  async expire(orderId: string) {
    await this.db.order.updateMany({ where: { id: orderId, status: OrderStatus.PENDING }, data: { status: OrderStatus.CANCELLED } });
  }

  // ─── Internals ───────────────────────────────────────────────────────────

  /**
   * Saves Paysera's settled payments for the order. If the payment list isn't
   * available yet, the paid order itself stands in, so it can't be lost.
   */
  private async recordPayment(orderId: string, payments: PayseraPayment[], fallback: { ref: string; amountMinor: number }) {
    const rows = payments.length
      ? payments.map((p) => ({ id: p.id, amountMinor: p.amount }))
      : [{ id: `order:${fallback.ref}`, amountMinor: fallback.amountMinor }];
    await this.markPaid(orderId, rows);
  }

  /** Saves the payments, moves the order to PAID and queues its purchase: all of it, or none. */
  private async markPaid(orderId: string, rows: { id: string; amountMinor: number }[]) {
    await this.db.$transaction(async (tx) => {
      // Paysera's callbacks and the success page often arrive together; they take turns here.
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
      for (const row of rows) {
        await tx.payment.upsert({
          where: { providerPaymentId: row.id },
          create: { orderId, providerPaymentId: row.id, status: PaymentStatus.SUCCEEDED, amountMinor: row.amountMinor },
          update: { status: PaymentStatus.SUCCEEDED },
        });
      }
      // A cancelled (expired) order that still got paid is revived: the customer paid, so they get the eSIM.
      await tx.order.updateMany({
        where: { id: orderId, status: { in: [OrderStatus.PENDING, OrderStatus.CANCELLED] } },
        data: { status: OrderStatus.PAID },
      });
      await enqueuePaidOrder(tx, orderId);
    });
  }
}
