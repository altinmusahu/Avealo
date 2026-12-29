import { Link } from "@/lib/i18n/navigation";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { Search } from "@/components/ui/icons";
import type { DestinationShortcut } from "@/lib/account/types";
import { getMessages, localizeHref } from "@/lib/i18n/server";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/account/trip-search.module.css";

export async function TripSearch({
  destinations,
  stacked = false,
}: {
  destinations: DestinationShortcut[];
  /** Title, search and chips in one column, for half-width slots. */
  stacked?: boolean;
}) {
  const { trip: t } = (await getMessages()).esims;
  return (
    <section
      className={styles.card}
      data-layout={stacked ? "stacked" : undefined}
      aria-labelledby="trip-search-title"
    >
      <div className={styles.searchCol}>
        <h2 id="trip-search-title" className={styles.title}>
          {t.title}
        </h2>
        <form action={await localizeHref(ROUTES.destinations)} className={styles.search} role="search">
          <Search className={styles.icon} />
          <label htmlFor="trip-search" className="visually-hidden">
            {t.search}
          </label>
          <input
            id="trip-search"
            name="q"
            type="search"
            className={styles.input}
            placeholder={t.search}
            autoComplete="off"
          />
          <button type="submit" className={`btn btn--primary btn--sm ${styles.submit}`}>
            {t.submit}
          </button>
        </form>
      </div>

      <ul className={styles.chips} aria-label={t.popular}>
        {destinations.map((destination) => (
          <li key={destination.slug}>
            <Link href={esimPath(destination.slug)} className={styles.chip}>
              <DestinationFlag entry={destination} size={30} />
              {destination.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
