import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@/components/ui/icons";
import type { CatalogueEntry } from "@/lib/catalogue";
import {
  cataloguePrice,
  destinationPhoto,
} from "@/lib/destination-presentation";
import { DestinationFlag } from "./DestinationFlag";
import styles from "@/styles/plans/destination-card.module.css";
import { esimPath } from "@/lib/routes";
export function DestinationCard({ entry }: { entry: CatalogueEntry }) {
  return (
    <Link href={esimPath(entry.slug)} className={styles.card}>
      <div className={styles.photo}>
        <Image
          src={destinationPhoto(entry)}
          alt={`${entry.name} travel destination`}
          fill
          sizes="(max-width: 600px) 45vw, (max-width: 900px) 30vw, 25vw"
        />
        <DestinationFlag entry={entry} className={styles.flag} />
      </div>
      <div className={styles.details}>
        <div>
          <h3>{entry.name}</h3>
          <p>
            From <strong>{cataloguePrice(entry.priceFrom)}</strong>
          </p>
        </div>
        <span className={styles.arrow}>
          <ArrowRight width={20} height={20} />
        </span>
      </div>
    </Link>
  );
}
