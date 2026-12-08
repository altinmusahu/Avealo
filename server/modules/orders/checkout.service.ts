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
import {
  CARD_METHOD_KEY,
  PaymentGatewayError,
  PAYSERA_RECEIVED,
  type PayseraGateway,
  type PayseraMethod,
  type PayseraPayment,
} from "@/server/core/paysera";
import { CLASSIC_LANG, CLASSIC_PAID, type ClassicCallback, type PayseraClassicGateway } from "@/server/core/paysera-classic";
import { planSummarySelect } from "@/server/modules/admin/admin.shared";
import { esimDetailsEmail } from "@/server/modules/admin/orders.emails";
import { ProviderError, type MegaEsimClient, type ProviderOrder, type ProviderPlan } from "./megaesim.client";
import { invoiceAttachmentFor } from "./invoice";
import { createWithOrderNumber } from "./order-number";

const PROVIDER_SLUG = "megaesim";
/** We sell at MegaEsim's live retail price, which is quoted in US dollars. */
const CURRENCY = Currency.USD;
/** A PROCESSING item untouched this long lost its worker mid-order; it's safe to re-send (same partner_ref). */
const STALE_PROCESSING_MS = 2 * 60 * 1000;

export type CheckoutPlan = ProviderPlan & { priceMinor: number };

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
 *   startCheckout     order PENDING → Paysera order + hosted payment page
 *   confirmPayment    Paysera says paid → order PAID, payment recorded
 *   fulfil            one MegaEsim order per eSIM → Esim row, order FULFILLED, email
 *   syncOrder         finishes eSIMs MegaEsim allocated slowly
 *
 * Every step is idempotent: the Paysera webhook, the success page and the
 * MegaEsim webhook can all run them, in any order, any number of times.
 */
export class CheckoutService {
  private cardMethodCache: { at: number; method: PayseraMethod | null } | null = null;

  constructor(
    private readonly db: PrismaClient,
    private readonly paysera: PayseraGateway,
    private readonly classic: PayseraClassicGateway,
    private readonly provider: MegaEsimClient,
    private readonly mailer: Mailer,
  ) {}

  get available() {
    return this.provider.configured && (this.paysera.configured || this.classic.configured || this.paymentFreeTest);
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
      !this.paysera.configured &&
      !this.classic.configured &&
      (process.env.NODE_ENV !== "production" || process.env.ALLOW_TEST_CHECKOUT === "true")
    );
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
    return this.classic.configured && this.provider.configured;
  }

  /** Whether the checkout page can offer "Pay by card". Never throws. */
  async cardPaymentsAvailable(amountMinor: number) {
    if (this.paymentFreeTest) return false;
    if (this.cardWindow) return true;
    const method = await this.cardMethod().catch((error) => {
      console.error("Paysera payment methods unavailable:", error);
      return null;
    });
    if (!method) return false;
    return (method.min_amount ?? 0) <= amountMinor && (method.max_amount ?? Infinity) >= amountMinor;
  }

  /** The plan with its live price, for the checkout page. */
  async quote(planId: string): Promise<CheckoutPlan> {
    const plan = await this.provider.getPlan(planId);
    return { ...plan, priceMinor: toMinor(plan.retail_price) };
  }

  /**
   * Creates the pending order and returns the Paysera payment page to send the
   * customer to. `buyer.id` is null for guest checkout: the order then only
   * has the email, where the eSIM and invoice are sent.
   */
  async startCheckout(
    buyer: { id: string | null; email: string },
    input: { entry: CatalogueEntry; planId: string; acceptTerms: boolean },
    origin: string,
    /** The payment page's language: an ISO 639-1 code such as "en" or "de". */
    language = "en",
    payment: { method: PayMethod; country: string | null } = { method: "other", country: null },
  ): Promise<CheckoutStart> {
    if (!this.available) throw new AppError(503, "CHECKOUT_UNAVAILABLE", "Checkout isn’t available right now");

    const plan = await this.quote(input.planId);
    if (plan.plan_kind === "number" && !input.acceptTerms) {
      throw new ValidationError("Please accept the plan terms", { fieldErrors: { acceptTerms: ["Required"] } });
    }
    const planRowId = await this.savePlan(input.entry, plan);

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

    const successUrl = `${origin}/checkout/success/?${new URLSearchParams({ order: order.id, key: this.returnKey(order.id) })}`;
    const retryUrl = `${origin}/checkout/?${new URLSearchParams({ plan: input.planId, from: input.entry.slug, cancelled: "1" })}`;

    // Card in the window on our page: hand the browser the signed request; Paysera's callback confirms the payment.
    if ((payment.method === "card" && this.cardWindow) || (!this.paysera.configured && this.classic.configured)) {
      const window = this.classic.windowRequest({
        orderId: order.id,
        amountMinor: plan.priceMinor,
        currency: CURRENCY,
        email: buyer.email,
        acceptUrl: successUrl,
        cancelUrl: retryUrl,
        callbackUrl: `${origin}/api/webhooks/paysera-classic/`,
        lang: CLASSIC_LANG[language] ?? "ENG",
        paytext: `Avealo order ${order.orderNumber}: ${input.entry.name} eSIM, ${plan.name}`,
      });
      return { window, successUrl, orderNumber: order.orderNumber };
    }

    try {
      const remote = await this.paysera.createOrder({
        reference: order.orderNumber,
        amountMinor: plan.priceMinor,
        currency: CURRENCY,
        successUrl,
        failureUrl: retryUrl,
        callbackUrl: `${origin}/api/webhooks/paysera/`,
      });
      await this.db.order.update({ where: { id: order.id }, data: { paymentRef: remote.order_id } });
      const linkInput = {
        orderId: remote.order_id,
        name: `${input.entry.name} eSIM · ${plan.name} (${order.orderNumber})`,
        amountMinor: plan.priceMinor,
        language,
        email: buyer.email,
        lifetimeSeconds: PAYMENT_LINK_LIFETIME_SECONDS,
      };
      const direct = payment.method === "card" ? await this.cardDirect(plan.priceMinor, payment.country) : null;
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
   * a paid order is recorded and delivered. Returns false for results we don't act on.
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
    await this.fulfil(order.id);
    return true;
  }

  /**
   * Asks Paysera about the order (never trusting the browser) and, once it's
   * paid in full, records the payment and delivers the eSIM.
   */
  async confirmPayment(orderId: string): Promise<CheckoutResult> {
    const order = await this.db.order.findUnique({
      where: { id: orderId },
      select: { id: true, orderNumber: true, status: true, totalMinor: true, currency: true, paymentRef: true },
    });
    if (!order) throw new NotFoundError("Order");

    if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.CANCELLED) {
      await this.fulfil(order.id);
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
      await this.fulfil(order.id);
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

  /** Saves the payments and moves the order to PAID. */
  private async markPaid(orderId: string, rows: { id: string; amountMinor: number }[]) {
    await this.db.$transaction([
      ...rows.map((row) =>
        this.db.payment.upsert({
          where: { providerPaymentId: row.id },
          create: { orderId, providerPaymentId: row.id, status: PaymentStatus.SUCCEEDED, amountMinor: row.amountMinor },
          update: { status: PaymentStatus.SUCCEEDED },
        }),
      ),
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
