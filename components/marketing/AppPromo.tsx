import { Logo } from "@/components/ui/Logo";
import { Smartphone } from "@/components/ui/icons";
import styles from "@/styles/marketing/app-promo.module.css";
export function AppPromo() {
  return (
    <section
      className={`container ${styles.section}`}
      id="app"
      aria-labelledby="app-title"
    >
      <div className={styles.banner}>
        <div className={styles.copy}>
          <h2 id="app-title">The Avealo app</h2>
          <p>
            Manage your eSIMs, track your data
            <br />
            and get connected on the go.
          </p>
          <div className={styles.stores} aria-label="Mobile apps coming soon">
            <span className={styles.store}>
              <Smartphone />
              <span>
                <small>Coming soon on the</small>
                <strong>App Store</strong>
              </span>
            </span>
            <span className={styles.store}>
              <svg viewBox="0 0 24 26" fill="none" aria-hidden="true">
                <path d="M2 2 15 13 2 24V2Z" fill="#61d8cc" />
                <path d="m2 2 16 8-3 3L2 2Z" fill="#6aabef" />
                <path d="m15 13 3 3-16 8 13-11Z" fill="#ee7e7b" />
                <path d="m15 13 3-3 5 3-5 3-3-3Z" fill="#f1c86b" />
              </svg>
              <span>
                <small>Coming soon on</small>
                <strong>Google Play</strong>
              </span>
            </span>
          </div>
        </div>
        <div className={styles.phone} aria-hidden="true" inert>
          <div className={styles.screen}>
            <div className={styles.status}>
              <span>9:41</span>
              <span>▮▮▮ &nbsp; ▰</span>
            </div>
            <span className={styles.notch} />
            <div className={styles.phoneLogo}>
              <Logo tone="light" />
            </div>
            <div className={styles.esim}>
              <h3>My eSIMs</h3>
              <div className={styles.plan}>
                <span className={styles.flag}>●</span>
                <div>
                  <strong>Japan</strong>
                  <small>10 GB · 30 days</small>
                </div>
                <span className={styles.active}>Active</span>
              </div>
              <div className={styles.meter}>
                <span />
              </div>
              <p>7.5 GB remaining</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
