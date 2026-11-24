import Image from "next/image";
import { StoreBadges } from "@/components/marketing/StoreBadges";
import { appStoreLinks } from "@/lib/app-stores";
import styles from "@/styles/marketing/app-promo.module.css";

export function AppPromo() {
  return (
    <section className={`container ${styles.section}`} id="app" aria-labelledby="app-title">
      <div className={styles.banner}>
        <Image src="/images/backg.png" alt="" fill sizes="(max-width: 1200px) 100vw, 1100px" className={styles.photo} />
        <div className={styles.copy}>
          <h2 id="app-title">Your eSIMs, in your pocket.</h2>
          <p>Buy, install and top up in a few taps. Track your data live and get alerts before you run out.</p>
          <StoreBadges links={appStoreLinks()} className={styles.stores} />
        </div>
      </div>
    </section>
  );
}
