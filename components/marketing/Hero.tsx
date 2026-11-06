import Image from "next/image";
import { ArrowRight, Search, Shield } from "@/components/ui/icons";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/marketing/hero.module.css";

export function Hero() {
  return (
    <section
      className={`container ${styles.hero}`}
      id="top"
      aria-labelledby="hero-title"
    >
      <div className={styles.copy}>
        <p className={styles.eyebrow}>Global eSIM for travelers</p>
        <h1 id="hero-title" className={styles.title}>
          Stay connected
          <br />
          wherever you <span>go</span>
        </h1>
        <p className={styles.lede}>
          Your next adventure. Already connected.
          <br />
          Travel eSIMs. Fast, flexible and hassle-free.
        </p>
        <form
          action={ROUTES.destinations}
          className={styles.search}
          role="search"
        >
          <Search className={styles.searchIcon} />
          <label htmlFor="hero-search" className="visually-hidden">
            Search a destination
          </label>
          <input
            id="hero-search"
            name="q"
            type="search"
            placeholder="Search a destination (e.g. Japan, USA, Italy)"
            autoComplete="off"
          />
          <button type="submit" aria-label="Find destination plans">
            <ArrowRight width={26} height={26} />
          </button>
        </form>
  
      </div>
      <div className={styles.art}>
        <svg width="0" height="0" aria-hidden="true">
          <defs>
            <clipPath id="travel-window" clipPathUnits="objectBoundingBox">
              <path d="M .75 0 H .87 Q 1 0 1 .13 V .83 Q 1 1 .83 1 H .16 Q -.04 1 .06 .8 L .39 .18 Q .48 0 .75 0 Z" />
            </clipPath>
          </defs>
        </svg>
        <span className={styles.swoosh} aria-hidden="true" />
        <div className={styles.window}>
          <Image
            src="/images/flight.jpg"
            alt="An airplane wing above sunlit clouds"
            fill
            priority
            sizes="(max-width: 700px) 90vw, 48vw"
          />
        </div>
      </div>
    </section>
  );
}
