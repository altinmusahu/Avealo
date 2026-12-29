import { Link } from "@/lib/i18n/navigation";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { ArrowRight, Globe } from "@/components/ui/icons";
import { findEntry, type CatalogueEntry } from "@/lib/catalogue";
import { getMessages } from "@/lib/i18n/server";
import type { Messages } from "@/lib/i18n/types";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/marketing/explore-destinations.module.css";

/**
 * The four big cards; `mark` is the large faded symbol behind the name (a globe when absent).
 * Their small labels (home.explore.eyebrows) are translated, keyed by slug.
 */
const FEATURED: { slug: keyof Messages["home"]["explore"]["eyebrows"]; mark?: string; tone: string }[] = [
  { slug: "japan", mark: "日本", tone: "rose" },
  { slug: "usa", tone: "dusk" },
  { slug: "italy", mark: "IT", tone: "teal" },
  { slug: "united-kingdom", mark: "UK", tone: "violet" },
];

/** Named after the destination, or by home.explore.labels where it reads better. */
const MORE = ["france", "spain", "thailand", "germany", "turkey", "switzerland", "europe-plus", "global"].map((slug) => ({ slug }));

function pick<T extends { slug: string }>(items: T[], entries: CatalogueEntry[]) {
  return items.flatMap((item) => {
    const entry = findEntry(item.slug, entries);
    return entry ? [{ ...item, entry }] : [];
  });
}

/** "Where to next?": featured destinations plus a grid of quick links. */
export async function ExploreDestinations({ entries }: { entries: CatalogueEntry[] }) {
  const featured = pick(FEATURED, entries);
  const more = pick(MORE, entries);
  const t = (await getMessages()).home.explore;
  const labels: Record<string, string | undefined> = t.labels;
  if (featured.length === 0 && more.length === 0) return null;

  return (
    <section className={`container ${styles.section}`} aria-labelledby="explore-title">
      <header className={styles.header}>
        <div>
          <p className="eyebrow">{t.eyebrow}</p>
          <h2 id="explore-title">{t.title}</h2>
          <p className={styles.lead}>
            {t.lead}
          </p>
        </div>
        <Link href={ROUTES.destinations} className={styles.all}>
          {t.cta} <ArrowRight />
        </Link>
      </header>

      {featured.length > 0 && (
        <ul className={styles.featured}>
          {featured.map(({ entry, slug, mark, tone }) => (
            <li key={entry.slug}>
              <Link href={esimPath(entry.slug)} className={styles.card} data-tone={tone}>
                <span className={styles.mark} aria-hidden="true">
                  {mark ?? <Globe />}
                </span>
                <span className={styles.cardText}>
                  <small>{t.eyebrows[slug]}</small>
                  <strong>{entry.name}</strong>
                  <span className={styles.explore}>
                    {t.explorePlans} <ArrowRight width={14} height={14} />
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
            <h3>{t.moreTitle}</h3>
            <span>{t.moreHint}</span>
          </div>
          <ul className={styles.more}>
            {more.map(({ entry }) => (
              <li key={entry.slug}>
                <Link href={esimPath(entry.slug)}>
                  <DestinationFlag entry={entry} size={22} />
                  <span>{labels[entry.slug] ?? entry.name}</span>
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
