import Link from "next/link";
import { CodeTile } from "@/components/ui/CodeTile";
import { ArrowUpRight } from "@/components/ui/icons";
import { destinations } from "@/lib/content";
import styles from "@/styles/marketing/destinations.module.css";
import { ROUTES, esimPath } from "@/lib/routes";

export function Destinations() {
  return (
    <section className={styles.panel} id="destinations" aria-labelledby="destinations-title">
      <div className="container">
        <header className={styles.header} data-reveal>
          <div>
            <p className="eyebrow">Destinations</p>
            <h2 id="destinations-title" className={`display ${styles.title}`}>
              Where to <span className="accent">next?</span>
            </h2>
          </div>
          <Link href={ROUTES.destinations} className="btn btn--sm">
            See all destinations
          </Link>
        </header>

        <ul className={styles.grid}>
          {destinations.map((destination, index) => (
            <li
              key={destination.code}
              data-reveal
              style={{ "--reveal-delay": `${(index % 4) * 70}ms` } as React.CSSProperties}
            >
              <Link href={esimPath(destination.slug)} className={styles.card}>
                <span className={styles.cardTop}>
                  <CodeTile code={destination.code} tone={destination.tone} size="sm" />
                  <ArrowUpRight className={styles.arrow} />
                </span>
                <strong className={styles.name}>{destination.name}</strong>
                <span className={styles.kind}>{destination.kind}</span>
                <span className={styles.price}>from {destination.price}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
