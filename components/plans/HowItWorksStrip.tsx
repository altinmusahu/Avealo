import { Cart, Check, Grid, Smartphone } from "@/components/ui/icons";
import { getMessages } from "@/lib/i18n/server";
import styles from "@/styles/plans/how-it-works-strip.module.css";

const ICONS = [Cart, Grid, Check];

/** The compact "How it works" band at the foot of the plan pages. */
export async function HowItWorksStrip() {
  const t = (await getMessages()).plans.strip;
  return (
    <section className={styles.strip} aria-labelledby="strip-title">
      <div className={styles.intro}>
        <span className={styles.phone} aria-hidden="true">
          <Smartphone width={18} height={18} />
        </span>
        <div>
          <h2 id="strip-title">{t.title}</h2>
          <p>{t.lead}</p>
        </div>
      </div>
      <ol className={styles.steps}>
        {ICONS.map((Icon, index) => (
          <li key={t.steps[index]}>
            <span className={styles.icon} aria-hidden="true">
              <Icon width={16} height={16} />
            </span>
            {t.steps[index]}
          </li>
        ))}
      </ol>
    </section>
  );
}
