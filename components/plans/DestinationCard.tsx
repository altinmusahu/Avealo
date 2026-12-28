import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { Price } from "@/components/currency/Currency";
import { ArrowRight } from "@/components/ui/icons";
import { usdMinor, type CatalogueEntry } from "@/lib/catalogue";
import { destinationPhoto } from "@/lib/destination-presentation";
import { esimPath } from "@/lib/routes";
import styles from "@/styles/plans/destination-card.module.css";
import { DestinationFlag } from "./DestinationFlag";

/** Photo card with the flag disc riding on the photo's bottom edge. */
export function DestinationCard({ entry }: { entry: CatalogueEntry }) {
  return (
    <Link href={esimPath(entry.slug)} className={styles.card}>
      <div className={styles.photo}>
        <Image
          src={destinationPhoto(entry)}
          alt={`${entry.name} travel destination`}
          fill
          sizes="(max-width: 600px) 90vw, (max-width: 1000px) 45vw, 280px"
        />
        <span className={styles.flag}>
          <DestinationFlag entry={entry} size={30} />
        </span>
      </div>
      <div className={styles.details}>
        <div>
          <h3>{entry.name}</h3>
          {entry.priceFrom !== null && (
            <p>From <strong><Price usdMinor={usdMinor(entry.priceFrom)} /></strong></p>
          )}
        </div>
        <span className={styles.arrow} aria-hidden="true">
          <ArrowRight />
        </span>
      </div>
    </Link>
  );
}
