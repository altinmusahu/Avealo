import Image from "next/image";
import Link from "next/link";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { ArrowRight, Chip, Signal, Star } from "@/components/ui/icons";
import { findEntry, planOptions } from "@/lib/catalogue";
import { cataloguePrice } from "@/lib/destination-presentation";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/marketing/popular-plans.module.css";

/** The four featured plans: which destination, which data size, which photo. */
const FEATURED = [
  { slug: "switzerland", gb: 10, photo: "/images/switzerland.jpg", alt: "Snowy peaks of the Swiss Alps", popular: true },
  { slug: "germany", gb: 10, photo: "/images/destinations/germany.jpg", alt: "A landmark in Germany" },
  { slug: "turkey", gb: 10, photo: "/images/turkey.jpg", alt: "Hot air balloons over Cappadocia" },
  { slug: "europe-plus", gb: 20, photo: "/images/italy.jpg", alt: "The Colosseum in Rome", name: "Europe" },
];

export function PopularPlans() {
  return (
    <section className={`container ${styles.section}`} id="destinations" aria-labelledby="popular-title">
      <header className={styles.header}>
        <div>
          <h2 id="popular-title">Popular eSIM plans</h2>
          <p>Top destinations, best value, ready in seconds.</p>
        </div>
        <Link href={ROUTES.destinations} className={styles.all}>
          See all destinations <ArrowRight />
        </Link>
      </header>

      <ul className={styles.grid}>
        {FEATURED.map((item) => {
          const entry = findEntry(item.slug)!;
          const plan = planOptions(entry).find((option) => option.dataGb === item.gb)!;
          const name = item.name ?? entry.name;
          return (
            <li key={item.slug} className={styles.card} data-popular={item.popular || undefined}>
              <Link href={`${esimPath(entry.slug)}?plan=${plan.id}`} className={styles.link}>
                <div className={styles.photo}>
                  <Image src={item.photo} alt={item.alt} fill sizes="(max-width: 640px) 90vw, (max-width: 1000px) 45vw, 280px" />
                  {item.popular && (
                    <span className={styles.badge}>
                      <Star width={11} height={11} /> Most popular
                    </span>
                  )}
                  <span className={styles.place}>
                    <DestinationFlag entry={entry} withCode size={30} />
                    <h3>{name}</h3>
                  </span>
                </div>
                <div className={styles.body}>
                  <ul className={styles.chips}>
                    <li>
                      <Signal width={12} height={12} /> 5G
                    </li>
                    <li>
                      <Chip width={12} height={12} />
                      {entry.kind === "country" ? "Instant eSIM" : "39 countries"}
                    </li>
                  </ul>
                  <div className={styles.foot}>
                    <div>
                      <strong className={styles.data}>{plan.dataGb} GB</strong>
                      <small>{plan.validityDays} days</small>
                    </div>
                    <span className={styles.price}>{cataloguePrice(plan.price)}</span>
                    <span className={styles.arrow} aria-hidden="true">
                      <ArrowRight />
                    </span>
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
