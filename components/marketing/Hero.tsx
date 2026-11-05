import Link from "next/link";
import { CodeTile } from "@/components/ui/CodeTile";
import { Search } from "@/components/ui/icons";
import { heroChips } from "@/lib/content";
import styles from "@/styles/marketing/hero.module.css";
import { BrandScene } from "./BrandScene";
import { ROUTES, esimPath } from "@/lib/routes";

export function Hero() {
  return (
    <section className={styles.hero} id="top" aria-labelledby="hero-title">
      <div className={styles.glow} aria-hidden="true" />

      <div className={`container ${styles.copy}`}>
        <p className={styles.badge}>
          <span className={styles.pulse} aria-hidden="true" />
          Travel eSIMs, installed in seconds
        </p>

        <h1 id="hero-title" className={`display ${styles.title}`}>
          Fly anywhere.
          <br />
          <span className="accent">Land connected.</span>
        </h1>

        <p className={styles.lede}>
          Avealo puts local mobile data on your phone before the wheels touch the runway. No plastic
          SIMs, no shop queues, no roaming surprises.
        </p>

        <form action={ROUTES.destinations} className={styles.search} role="search">
          <Search className={styles.searchIcon} />
          <label htmlFor="hero-search" className="visually-hidden">
            Where are you flying?
          </label>
          <input
            id="hero-search"
            name="q"
            type="search"
            className={styles.searchInput}
            placeholder="Where are you flying?"
            autoComplete="off"
          />
          <button type="submit" className="btn btn--primary btn--sm">
            Find plans
          </button>
        </form>

        <ul className={styles.chips} aria-label="Popular destinations">
          {heroChips.map((chip) => (
            <li key={chip.code}>
              <Link href={esimPath(chip.slug)} className={styles.chip}>
                <CodeTile code={chip.code} tone={chip.tone} size="xs" shape="circle" />
                {chip.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className={styles.stage}>
        <BrandScene />
      </div>
    </section>
  );
}
