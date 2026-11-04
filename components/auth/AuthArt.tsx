import { BrandScene } from "@/components/marketing/BrandScene";
import { PhoneMockup } from "@/components/marketing/PhoneMockup";
import styles from "@/styles/auth/auth-art.module.css";

/** Blue panel for the log-in screen: the globe scene and a welcome line. */
export function LoginArt() {
  return (
    <>
      <div className={styles.sceneStage}>
        <BrandScene />
      </div>

      <div className={styles.copy}>
        <h2 className={`display ${styles.headline}`}>
          Welcome back,
          <br />
          <span className={styles.headlineSoft}>traveler.</span>
        </h2>
        <p className={styles.lede}>Your eSIMs, top-ups and receipts, all in one place.</p>
      </div>
    </>
  );
}

/** Light panel for sign-up: the app's home screen on a phone. */
export function SignUpArt() {
  return (
    <>
      <div className={styles.phoneStage}>
        <PhoneMockup />
      </div>

      <div className={styles.copy}>
        <h2 className={`display ${styles.headline} ${styles.headlineInk}`}>
          Your first trip
          <br />
          <span className="accent">starts here.</span>
        </h2>
        <p className={`${styles.lede} ${styles.ledeInk}`}>
          One account for every trip: buy, install and top up from the web or the app.
        </p>
      </div>
    </>
  );
}
