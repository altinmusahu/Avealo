import "server-only";
import type { TopUpOption } from "@/lib/account/types";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { EsimStatus, OrderItemType } from "@/lib/generated/prisma/enums";
import { dataLabel, planDestination } from "@/lib/admin/labels";
import { NotFoundError } from "@/server/core/errors";
import { planSummarySelect } from "@/server/modules/admin/admin.shared";
import { UNSOLD_DAYS } from "@/server/modules/catalogue/catalogue";
import { KEEPGO_PROVIDER, optionCode, SHOP_CURRENCY, tierFor, type SupplierOption } from "@/server/modules/catalogue/import";
import { planSlug } from "@/server/modules/catalogue/plan-id";
import { pricePlan } from "@/server/modules/catalogue/pricing";
import { getSettings } from "@/server/modules/catalogue/settings";
import { toOption } from "@/server/modules/catalogue/sync";
import type { KeepgoClient } from "@/server/modules/keepgo/client";
import type { CheckoutProduct } from "./checkout.service";

const TTL_MS = 5 * 60 * 1000;
const MAX_CACHED = 1000;

type Offer = { option: SupplierOption; code: string; planId: string | null; priceMinor: number };

/** More data for an eSIM the customer already has, limited to what Keepgo offers for that very line. */
export class TopUpService {
  private readonly cache = new Map<string, { at: number; options: SupplierOption[] }>();

  constructor(
    private readonly db: PrismaClient,
    private readonly keepgo: KeepgoClient,
  ) {}

  /** The eSIM, if it belongs to the user and can take more data. */
  private find(userId: string, esimId: string) {
    return this.db.esim.findFirst({
      where: {
        id: esimId,
        userId,
        provider: { slug: KEEPGO_PROVIDER.slug },
        status: { not: EsimStatus.CANCELLED },
        blockedAt: null,
        orderItem: { plan: { bundleId: { not: null } } },
      },
      select: {
        id: true,
        iccid: true,
        orderItem: {
          select: {
            plan: {
              select: { ...planSummarySelect, bundleId: true, providerId: true, countries: { select: { ...planSummarySelect.countries.select, countryId: true } }, bundle: true },
            },
          },
        },
      },
    });
  }

  private async offers(esim: NonNullable<Awaited<ReturnType<TopUpService["find"]>>>, fresh: boolean): Promise<Offer[]> {
    const { bundle } = esim.orderItem.plan;
    if (!bundle) return [];
    let known = this.cache.get(esim.iccid);
    if (!known || fresh || Date.now() - known.at > TTL_MS) {
      const refills = await this.keepgo.getAvailableRefills(esim.iccid);
      known = {
        at: Date.now(),
        // Keepgo identifies a refill by its amount, so one without an amount can't be ordered.
        options: refills
          .filter((refill) => refill.price_usd > 0 && refill.amount_mb !== null && (bundle.isUnlimited || refill.amount_mb > 0))
          .map((refill) => toOption(refill, bundle.isUnlimited))
          .filter((option) => option.validityDays !== UNSOLD_DAYS),
      };
      if (this.cache.size >= MAX_CACHED) this.cache.clear();
      this.cache.set(esim.iccid, known);
    }

    const [settings, plans] = await Promise.all([
      getSettings(this.db),
      this.db.plan.findMany({
        where: { bundleId: bundle.id },
        select: { id: true, providerPackageCode: true, priceOverrideMinor: true, allowBelowCost: true, archivedAt: true },
      }),
    ]);
    const planByCode = new Map(plans.map((plan) => [plan.providerPackageCode, plan]));
    const seen = new Set<string>();
    return known.options
      .flatMap((option) => {
        const code = optionCode(bundle.id, option);
        const plan = planByCode.get(code);
        const { priceMinor, saleBlocked } = pricePlan(
          { costMinor: option.costMinor, priceOverrideMinor: plan?.priceOverrideMinor ?? null, allowBelowCost: plan?.allowBelowCost ?? false, bundle },
          settings,
        );
        if (saleBlocked || plan?.archivedAt || seen.has(code)) return [];
        seen.add(code);
        return [{ option, code, planId: plan?.id ?? null, priceMinor }];
      })
      .sort((a, b) => a.priceMinor - b.priceMinor);
  }

  /** What the customer can add. Empty when the plan can't be topped up, or Keepgo can't be asked right now. */
  async options(userId: string, esimId: string): Promise<TopUpOption[]> {
    const esim = this.keepgo.purchasesEnabled ? await this.find(userId, esimId) : null;
    if (!esim) return [];
    try {
      return (await this.offers(esim, false)).map(({ option, code, priceMinor }) => ({
        id: planSlug(code),
        dataMb: option.dataMb,
        extraDays: option.validityDays,
        priceMinor,
        currency: SHOP_CURRENCY,
      }));
    } catch (error) {
      console.error("Top-up options unavailable:", (error as Error).message);
      return [];
    }
  }

  /** The chosen top-up at its current price; throws when the eSIM isn't the user's or no longer offers it. */
  async product(userId: string, esimId: string, optionId: string): Promise<CheckoutProduct> {
    const esim = await this.find(userId, esimId);
    if (!esim) throw new NotFoundError("eSIM");
    const offer = (await this.offers(esim, true)).find(({ code }) => planSlug(code) === optionId);
    if (!offer) throw new NotFoundError("Top-up");
    const { plan } = esim.orderItem;
    return {
      planId: offer.planId ?? (await this.savePlan(plan, offer)),
      type: OrderItemType.TOP_UP,
      targetEsimId: esim.id,
      priceMinor: offer.priceMinor,
      costMinor: offer.option.costMinor,
      title: `Top-up · ${planDestination(plan)} ${dataLabel(offer.option.dataMb)}`,
      cancelPath: `/account/esims/${esim.id}/?cancelled=1`,
    };
  }

  /** Orders need a plan row. A refill that isn't sold as a new eSIM gets one that's never shown in the catalogue. */
  private async savePlan(plan: NonNullable<Awaited<ReturnType<TopUpService["find"]>>>["orderItem"]["plan"], { option, code }: Offer) {
    const saved = await this.db.plan.upsert({
      where: { providerId_providerPackageCode: { providerId: plan.providerId, providerPackageCode: code } },
      create: {
        ...option,
        slug: planSlug(code),
        providerId: plan.providerId,
        providerPackageCode: code,
        bundleId: plan.bundleId,
        tier: tierFor(option.validityDays),
        coverage: plan.coverage,
        destinationName: plan.destinationName,
        withdrawnAt: new Date(),
        countries: { create: plan.countries.map(({ countryId }) => ({ countryId })) },
      },
      update: {},
      select: { id: true },
    });
    return saved.id;
  }
}
