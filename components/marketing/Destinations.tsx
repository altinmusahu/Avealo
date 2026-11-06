import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@/components/ui/icons";
import { cataloguePrice } from "@/lib/destination-presentation";
import { CATALOGUE } from "@/lib/catalogue";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/marketing/destinations.module.css";

const POPULAR = ["switzerland", "italy", "turkey", "france"];
export function Destinations() {
  return (
    <section
      className={`container ${styles.section}`}
      id="destinations"
      aria-labelledby="destinations-title"
    >
      <header className={styles.header}>
        <h2 id="destinations-title">Popular destinations</h2>
        <Link href={ROUTES.destinations}>
          View all destinations <ArrowRight width={22} height={22} />
        </Link>
      </header>
      <div className={styles.grid}>
        {POPULAR.map((slug) => {
          const destination = CATALOGUE.find((entry) => entry.slug === slug)!;
          return (
            <Link key={slug} href={esimPath(slug)} className={styles.card}>
              <div className={styles.photo}>
                <Image
                  src={`/images/${slug}.jpg`}
                  alt={
                    slug === "switzerland"
                      ? "A turquoise lake in the Swiss Alps"
                      : slug === "italy"
                        ? "The Colosseum in Rome"
                        : slug === "turkey"
                          ? "Hot air balloons over Cappadocia"
                          : "The Eiffel Tower in Paris"
                  }
                  fill
                  sizes="(max-width: 600px) 46vw, 25vw"
                />
              </div>
              <div className={styles.details}>
                <div>
                  <h3>{destination.name}</h3>
                  <p>
                    From{" "}
                    <strong>{cataloguePrice(destination.priceFrom)}</strong>
                  </p>
                </div>
                <span className={styles.arrow}>
                  <ArrowRight width={23} height={23} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
