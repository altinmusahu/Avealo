import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { Price } from "@/components/currency/Currency";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { Carousel } from "@/components/ui/Carousel";
import { ArrowRight, Chip, Star } from "@/components/ui/icons";
import { daysLabel, findEntry, planSizeLabel, usdMinor, type CatalogueEntry, type PlanOption } from "@/lib/catalogue";
import { format, plural } from "@/lib/i18n/format";
import { getLocale, getMessages } from "@/lib/i18n/server";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/marketing/popular-plans.module.css";

/**
 * The featured plans in the slider: which destination, which data size, which
 * photo. Photo descriptions (home.popular.photoAlt) and display names
 * (home.popular.names) are translated, keyed by slug.
 */
const FEATURED = [
  { slug: "switzerland", gb: 10, photo: "/images/switzerland.jpg", popular: true },
  { slug: "germany", gb: 10, photo: "/images/destinations/germany.jpg" },
  { slug: "turkey", gb: 10, photo: "/images/turkey.jpg" },
  { slug: "europe-plus", gb: 20, photo: "/images/italy.jpg" },
  { slug: "italy", gb: 10, photo: "/images/destinations/italy.jpg" },
  { slug: "france", gb: 10, photo: "/images/destinations/france.jpg" },
  { slug: "spain", gb: 10, photo: "/images/destinations/spain.jpg" },
  { slug: "greece", gb: 10, photo: "/images/destinations/greece.jpg" },
] as const;

type PopularItem = { item: (typeof FEATURED)[number]; entry: CatalogueEntry; plan: PlanOption | undefined };

/** The featured destinations on sale, each with its plan of the featured size (30 days if there's a choice). */
export async function popularPlans(
  entries: CatalogueEntry[],
  plansOf: (entry: CatalogueEntry) => Promise<PlanOption[] | null>,
): Promise<PopularItem[]> {
  const items = FEATURED.map(async (item) => {
    const entry = findEntry(item.slug, entries);
    if (!entry) return [];
    const sized = ((await plansOf(entry)) ?? []).filter((plan) => plan.dataGb === item.gb && plan.details?.kind === "data");
    return [{ item, entry, plan: sized.find((plan) => plan.validityDays === 30) ?? sized[0] }];
  });
  return (await Promise.all(items)).flat();
}

export async function PopularPlans({ items: featured }: { items: PopularItem[] }) {
  const [locale, { home }] = await Promise.all([getLocale(), getMessages()]);
  const t = home.popular;
  const names: Record<string, string | undefined> = t.names;
  if (featured.length === 0) return null;

  return (
    <section className={`container ${styles.section}`} id="destinations" aria-labelledby="popular-title">
      <header className={styles.header}>
        <h2 id="popular-title">{t.titlePreview}</h2>
        <Link href={ROUTES.destinations} className={styles.all}>
          {t.seeAll} <ArrowRight />
        </Link>
      </header>

      <Carousel label={t.carouselLabel}>
      <ul className={styles.grid}>
        {featured.map(({ item, entry, plan }) => {
          const name = names[item.slug] ?? entry.name;
          const popular = "popular" in item && item.popular;
          const path = esimPath(entry.slug);
          return (
            <li key={item.slug} className={styles.card} data-popular={popular || undefined}>
              <Link href={plan ? `${path}?plan=${plan.id}` : path} className={styles.link}>
                <div className={styles.photo}>
                  <Image src={item.photo} alt={t.photoAlt[item.slug]} fill sizes="(max-width: 640px) 90vw, (max-width: 1000px) 45vw, 280px" />
                  {popular && (
                    <span className={styles.badge}>
                      <Star width={11} height={11} /> {t.mostPopular}
                    </span>
                  )}
                  <span className={styles.place}>
                    <DestinationFlag entry={entry} size={30} />
                    <h3>{name}</h3>
                  </span>
                </div>
                <div className={styles.body}>
                  {plan && <ul className={styles.chips}>
                    <li>
                      <Chip width={12} height={12} />
                      {entry.countryCount ? format(t.countries, { count: entry.countryCount }) : t.instant}
                    </li>
                  </ul>}
                  <div className={styles.foot}>
                    {plan && <>
                      <div>
                        <strong className={styles.data}>{planSizeLabel(plan.dataGb)}</strong>
                        <small>{plan.validityDays === null ? daysLabel(null) : plural(locale, plan.validityDays, t.days)}</small>
                      </div>
                      <span className={styles.price}><Price usdMinor={usdMinor(plan.price)} /></span>
                    </>}
                    <span className={styles.viewPlan}>
                      {plan ? t.viewPlan : t.viewPlans} <ArrowRight width={14} height={14} />
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      </Carousel>
    </section>
  );
}
