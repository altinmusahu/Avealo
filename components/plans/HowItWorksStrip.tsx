import { Cart, Check, Grid, Smartphone } from "@/components/ui/icons";
import styles from "@/styles/plans/how-it-works-strip.module.css";

const STEPS = [
  { label: "1. Choose a plan", icon: Cart },
  { label: "2. Install your eSIM", icon: Grid },
  { label: "3. Stay connected", icon: Check },
];

/** The compact "How it works" band at the foot of the plan pages. */
export function HowItWorksStrip() {
  return (
    <section className={styles.strip} aria-labelledby="strip-title">
      <div className={styles.intro}>
        <span className={styles.phone} aria-hidden="true">
          <Smartphone width={18} height={18} />
        </span>
        <div>
          <h2 id="strip-title">How it works</h2>
          <p>Get online in 3 simple steps.</p>
        </div>
      </div>
      <ol className={styles.steps}>
        {STEPS.map(({ label, icon: Icon }) => (
          <li key={label}>
            <span className={styles.icon} aria-hidden="true">
              <Icon width={16} height={16} />
            </span>
            {label}
          </li>
        ))}
      </ol>
    </section>
  );
}
