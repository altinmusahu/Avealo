import { Link } from "@/lib/i18n/navigation";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { ArrowRight, Globe } from "@/components/ui/icons";
import { findEntry, type CatalogueEntry } from "@/lib/catalogue";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/marketing/explore-destinations.module.css";

/** The four big cards; `mark` is the large faded symbol behind the name (a globe when absent). */
const FEATURED: { slug: string; eyebrow: string; mark?: string; tone: string }[] = [
  { slug: "japan", eyebrow: "Asia · Country eSIM", mark: "日本", tone: "rose" },
  { slug: "usa", eyebrow: "North America", tone: "dusk" },
  { slug: "italy", eyebrow: "Europe · Country eSIM", mark: "IT", tone: "teal" },
  { slug: "united-kingdom", eyebrow: "Europe · Country eSIM", mark: "UK", tone: "violet" },
];

const MORE: { slug: string; label?: string }[] = [
  { slug: "france" },
  { slug: "spain" },
  { slug: "thailand" },
  { slug: "germany" },
  { slug: "turkey" },
  { slug: "switzerland" },
  { slug: "europe-plus", label: "Europe region" },
  { slug: "global", label: "Global options" },
];

function pick<T extends { slug: string }>(items: T[], entries: CatalogueEntry[]) {
  return items.flatMap((item) => {
    const entry = findEntry(item.slug, entries);
    return entry ? [{ ...item, entry }] : [];
  });
}

/** "Where to next?": featured destinations plus a grid of quick links. */
export function ExploreDestinations({ entries }: { entries: CatalogueEntry[] }) {
  const featured = pick(FEATURED, entries);
  const more = pick(MORE, entries);
  if (featured.length === 0 && more.length === 0) return null;

  return (
    <section className={`container ${styles.section}`} aria-labelledby="explore-title">
      <header className={styles.header}>
        <div>
          <p className="eyebrow">Where to next?</p>
          <h2 id="explore-title">Travel eSIMs for places worth exploring.</h2>
          <p className={styles.lead}>
            From a few days in Europe to a longer journey across Asia or North America, start with your destination.
            Availability depends on the live catalogue.
          </p>
        </div>
        <Link href={ROUTES.destinations} className={styles.all}>
          Find a travel eSIM <ArrowRight />
        </Link>
      </header>

      {featured.length > 0 && (
        <ul className={styles.featured}>
          {featured.map(({ entry, eyebrow, mark, tone }) => (
            <li key={entry.slug}>
              <Link href={esimPath(entry.slug)} className={styles.card} data-tone={tone}>
                <span className={styles.mark} aria-hidden="true">
                  {mark ?? <Globe />}
                </span>
                <span className={styles.cardText}>
                  <small>{eyebrow}</small>
                  <strong>{entry.name}</strong>
                  <span className={styles.explore}>
                    Explore plans <ArrowRight width={14} height={14} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {more.length > 0 && (
        <>
          <div className={styles.moreHeader}>
            <h3>More destinations to discover</h3>
            <span>Search by country or choose a region</span>
          </div>
          <ul className={styles.more}>
            {more.map(({ entry, label }) => (
              <li key={entry.slug}>
                <Link href={esimPath(entry.slug)}>
                  <DestinationFlag entry={entry} size={22} />
                  <span>{label ?? entry.name}</span>
                  <ArrowRight className={styles.arrow} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
