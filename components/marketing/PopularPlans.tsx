import Image from "next/image";
import Link from "next/link";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { Carousel } from "@/components/ui/Carousel";
import { ArrowRight, Chip, Signal, Star } from "@/components/ui/icons";
import { findEntry, planOptions, type CatalogueEntry } from "@/lib/catalogue";
import { cataloguePrice } from "@/lib/destination-presentation";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/marketing/popular-plans.module.css";

/** The featured plans in the slider: which destination, which data size, which photo. */
const FEATURED = [
  { slug: "switzerland", gb: 10, photo: "/images/switzerland.jpg", alt: "Snowy peaks of the Swiss Alps", popular: true },
  { slug: "germany", gb: 10, photo: "/images/destinations/germany.jpg", alt: "A landmark in Germany" },
  { slug: "turkey", gb: 10, photo: "/images/turkey.jpg", alt: "Hot air balloons over Cappadocia" },
  { slug: "europe-plus", gb: 20, photo: "/images/italy.jpg", alt: "The Colosseum in Rome", name: "Europe" },
  { slug: "italy", gb: 10, photo: "/images/destinations/italy.jpg", alt: "A landmark in Italy" },
  { slug: "france", gb: 10, photo: "/images/destinations/france.jpg", alt: "A landmark in France" },
  { slug: "spain", gb: 10, photo: "/images/destinations/spain.jpg", alt: "A landmark in Spain" },
  { slug: "greece", gb: 10, photo: "/images/destinations/greece.jpg", alt: "A landmark in Greece" },
];

export function PopularPlans({ entries }: { entries: CatalogueEntry[] }) {
  const featured = FEATURED.flatMap((item) => {
    const entry = findEntry(item.slug, entries);
    return entry ? [{ item, entry }] : [];
  });
  if (featured.length === 0) return null;

  const preview = featured.some(({ entry }) => entry.providerSlug);
  return (
    <section className={`container ${styles.section}`} id="destinations" aria-labelledby="popular-title">
      <header className={styles.header}>
        <h2 id="popular-title">{preview ? "Popular destinations" : "Popular eSIM plans"}</h2>
        <Link href={ROUTES.destinations} className={styles.all}>
          See all destinations <ArrowRight />
        </Link>
      </header>

      <Carousel label="Popular destinations">
      <ul className={styles.grid}>
        {featured.map(({ item, entry }) => {
          const plan = planOptions(entry).find((option) => option.dataGb === item.gb);
          const name = item.name ?? entry.name;
          const path = esimPath(entry.slug);
          return (
            <li key={item.slug} className={styles.card} data-popular={item.popular || undefined}>
              <Link href={plan ? `${path}?plan=${plan.id}` : path} className={styles.link}>
                <div className={styles.photo}>
                  <Image src={item.photo} alt={item.alt} fill sizes="(max-width: 640px) 90vw, (max-width: 1000px) 45vw, 280px" />
                  {item.popular && (
                    <span className={styles.badge}>
                      <Star width={11} height={11} /> Most popular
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
                      <Signal width={12} height={12} /> 5G
                    </li>
                    <li>
                      <Chip width={12} height={12} />
                      {entry.countryCount ? `${entry.countryCount} countries` : "Instant eSIM"}
                    </li>
                  </ul>}
                  <div className={styles.foot}>
                    {plan && <>
                      <div>
                        <strong className={styles.data}>{plan.dataGb} GB</strong>
                        <small>{plan.validityDays} days</small>
                      </div>
                      <span className={styles.price}>{cataloguePrice(plan.price)}</span>
                    </>}
                    <span className={styles.viewPlan}>
                      {plan ? "View plan" : "View plans"} <ArrowRight width={14} height={14} />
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
