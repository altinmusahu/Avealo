import Image from "next/image";
import { CodeTile } from "@/components/ui/CodeTile";
import styles from "@/styles/marketing/phone-mockup.module.css";

/** Static illustration of the app's home screen. */
export function PhoneMockup() {
  return (
    <div className={styles.phone} aria-hidden="true">
      <div className={styles.screen}>
        <span className={styles.island} />

        <div className={styles.toast}>
          <Image src="/brand/avealo-mark.png" alt="" width={22} height={17} />
          <span>
            <strong>Welcome to Zürich</strong>
            <span>You’re online with Avealo</span>
          </span>
        </div>

        <div className={styles.appLogo}>
          <Image src="/brand/avealo-mark.png" alt="" width={24} height={18} />
          Avealo
        </div>

        <div className={styles.activeCard}>
          <svg className={styles.ring} viewBox="0 0 48 48">
            <circle cx="24" cy="24" r="19" className={styles.ringTrack} />
            <circle cx="24" cy="24" r="19" className={styles.ringValue} strokeDasharray="119" strokeDashoffset="40" />
          </svg>
          <span className={styles.ringValueText}>3.2</span>
          <span className={styles.activeText}>
            <small>Active</small>
            <strong>Switzerland</strong>
            <span>GB left · 4 days</span>
          </span>
        </div>

        <p className={styles.popular}>Popular</p>
        <div className={styles.popularGrid}>
          <span className={styles.popularCard}>
            <CodeTile code="HND" tone="navy" size="sm" />
            Japan
          </span>
          <span className={styles.popularCard}>
            <CodeTile code="JFK" tone="sky" size="sm" />
            USA
          </span>
        </div>
      </div>
    </div>
  );
}
