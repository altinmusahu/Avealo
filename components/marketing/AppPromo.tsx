import Image from "next/image";
import { Smartphone } from "@/components/ui/icons";
import styles from "@/styles/marketing/app-promo.module.css";

const STORES = [
  { small: "Download for", name: "iPhone" },
  { small: "Get it for", name: "Android" },
];

export function AppPromo() {
  return (
    <section className={styles.panel} id="app" aria-labelledby="app-title">
      <div className="container">
        <div className={styles.banner} data-reveal>
          <div className={styles.copy}>
            <p className={`eyebrow ${styles.eyebrow}`}>The Avealo app</p>
            <h2 id="app-title" className={`display ${styles.title}`}>
              Buy, install and
              <br />
              top up
              <br />
              <span className={styles.titleSoft}>from your pocket.</span>
            </h2>
            <p className={styles.lede}>One account for every trip, on the web and on your phone.</p>

            {/* The apps aren't in the stores yet, so these aren't links. */}
            <ul className={styles.stores}>
              {STORES.map((store) => (
                <li key={store.name}>
                  <span className={styles.store} title="Coming soon">
                    <Smartphone />
                    <span>
                      <small>{store.small}</small>
                      <strong>{store.name}</strong>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className={styles.iconStage} aria-hidden="true">
            <div className={styles.appIcon}>
              <Image src="/brand/avealo-mark-lg.png" alt="" width={944} height={720} sizes="160px" />
            </div>
            <span className={styles.iconShadow} />
          </div>
        </div>
      </div>
    </section>
  );
}
