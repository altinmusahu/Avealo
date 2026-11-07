import Image from "next/image";
import { AppleLogo, PlayLogo } from "@/components/ui/icons";
import styles from "@/styles/marketing/app-promo.module.css";

export function AppPromo() {
  return (
    <section className={`container ${styles.section}`} id="app" aria-labelledby="app-title">
      <div className={styles.banner}>
        <Image src="/images/backg.png" alt="" fill sizes="(max-width: 1200px) 100vw, 1100px" className={styles.photo} />
        <div className={styles.copy}>
          <h2 id="app-title">Your eSIMs, in your pocket.</h2>
          <p>Buy, install and top up in a few taps. Track your data live and get alerts before you run out.</p>
          <div className={styles.stores} aria-label="Mobile apps, coming soon">
            <span className={styles.store}>
              <AppleLogo />
              <span>
                <small>Download on the</small>
                <strong>App Store</strong>
              </span>
            </span>
            <span className={styles.store}>
              <PlayLogo />
              <span>
                <small>Get it on</small>
                <strong>Google Play</strong>
              </span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
