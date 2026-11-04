import Link from "next/link";
import { Search } from "@/components/ui/icons";
import type { DestinationShortcut } from "@/lib/account/types";
import styles from "@/styles/account/trip-search.module.css";

export function TripSearch({ destinations }: { destinations: DestinationShortcut[] }) {
  return (
    <section className={styles.card} aria-labelledby="trip-search-title">
      <div className={styles.searchCol}>
        <h2 id="trip-search-title" className={styles.title}>
          Planning another trip?
        </h2>
        <form action="/account/buy" className={styles.search} role="search">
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
            <Link href={`/account/buy?destination=${destination.slug}`} className={styles.chip}>
              <span className={styles.code} data-tone={destination.tone} aria-hidden="true">
                {destination.code}
              </span>
              {destination.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
