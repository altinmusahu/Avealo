import { Bell, Handset, Plus } from "@/components/ui/icons";
import { appFeatures, type Feature } from "@/lib/content";
import styles from "@/styles/marketing/app-showcase.module.css";
import { PhoneMockup } from "./PhoneMockup";

const ICONS: Record<Feature["icon"], React.ReactNode> = {
  phone: <Handset />,
  plus: <Plus />,
  bell: <Bell />,
};

export function AppShowcase() {
  return (
    <section className={styles.panel} id="features" aria-labelledby="features-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.phoneStage} data-reveal>
          <PhoneMockup />
        </div>

        <div className={styles.copy} data-reveal>
          <p className="eyebrow">Everything in one app</p>
          <h2 id="features-title" className={`display ${styles.title}`}>
            Your trip data,
            <br />
            <span className="accent">always in view.</span>
          </h2>

          <ul className={styles.features}>
            {appFeatures.map((feature) => (
              <li key={feature.title} className={styles.feature}>
                <span className={styles.featureIcon} aria-hidden="true">
                  {ICONS[feature.icon]}
                </span>
                <span>
                  <strong>{feature.title}</strong>
                  <span>{feature.body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
