import Image from "next/image";
import { Globe } from "@/components/ui/icons";
import type { CatalogueEntry } from "@/lib/catalogue";
import styles from "@/styles/plans/destination-flag.module.css";
export function DestinationFlag({
  entry,
  className = "",
}: {
  entry: CatalogueEntry;
  className?: string;
}) {
  const code =
    entry.kind === "country"
      ? entry.code.toLowerCase()
      : entry.slug === "europe-plus"
        ? "eu"
        : null;
  return (
    <span className={`${styles.flag} ${className}`} aria-hidden="true">
      {code ? (
        <Image
          src={`/images/flags/${code}.svg`}
          alt=""
          width={32}
          height={24}
          unoptimized
        />
      ) : (
        <Globe width={24} height={24} />
      )}
    </span>
  );
}
