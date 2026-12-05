import { Link } from "@/lib/i18n/navigation";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { Search } from "@/components/ui/icons";
import type { DestinationShortcut } from "@/lib/account/types";
import { ROUTES, esimPath } from "@/lib/routes";
import styles from "@/styles/account/trip-search.module.css";

export function TripSearch({
  destinations,
  stacked = false,
}: {
  destinations: DestinationShortcut[];
  /** Title, search and chips in one column, for half-width slots. */
  stacked?: boolean;
}) {
  return (
    <section
      className={styles.card}
      data-layout={stacked ? "stacked" : undefined}
      aria-labelledby="trip-search-title"
    >
      <div className={styles.searchCol}>
        <h2 id="trip-search-title" className={styles.title}>
          Planning another trip?
        </h2>
        <form action={ROUTES.destinations} className={styles.search} role="search">
          <Search className={styles.icon} />
          <label htmlFor="trip-search" className="visually-hidden">
            Search a country or region
          </label>
          <input
            id="trip-search"
            name="q"
            type="search"
            className={styles.input}
            placeholder="Search a country or region"
            autoComplete="off"
          />
          <button type="submit" className={`btn btn--primary btn--sm ${styles.submit}`}>
            Search
          </button>
        </form>
      </div>

      <ul className={styles.chips} aria-label="Popular destinations">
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
