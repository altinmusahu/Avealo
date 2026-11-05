import Link from "next/link";
import { CodeTile } from "@/components/ui/CodeTile";
import { ArrowRight } from "@/components/ui/icons";
import { kindLabel, regionLabel, sizeChips, toneFor, type CatalogueEntry } from "@/lib/catalogue";
import styles from "@/styles/plans/destination-card.module.css";
import { esimPath } from "@/lib/routes";

export function DestinationCard({ entry }: { entry: CatalogueEntry }) {
  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <CodeTile code={entry.code} tone={toneFor(entry)} size="sm" />
        <div className={styles.titles}>
          <h3 className={styles.name}>{entry.name}</h3>
          <p className={styles.region}>{regionLabel(entry.region)}</p>
        </div>
        <span className={styles.kind} data-kind={entry.kind}>
          {kindLabel(entry)}
        </span>
      </header>

      <ul className={styles.sizes} aria-label="Data sizes">
        {sizeChips(entry).map((gb) => (
          <li key={gb}>{gb} GB</li>
        ))}
      </ul>

      <footer className={styles.footer}>
        <span>
          from <strong>{entry.priceFrom}</strong>
        </span>
        <Link href={esimPath(entry.slug)} className={styles.link}>
          View plans
          <ArrowRight width={13} height={13} />
          <span className="visually-hidden"> for {entry.name}</span>
        </Link>
      </footer>
    </article>
  );
}
