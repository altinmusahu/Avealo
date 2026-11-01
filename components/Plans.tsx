import { plans } from "@/lib/content";
import styles from "./Plans.module.css";

export function Plans() {
  return (
    <section className={styles.section} id="plans" aria-labelledby="plans-title">
      <div className="container">
        <header className={styles.header} data-reveal>
          <p className="eyebrow">Plans</p>
          <h2 id="plans-title" className={styles.title}>
            <span className="display">Pick your </span>
            <span className={`serif ${styles.accent}`}>road.</span>
          </h2>
        </header>

        <ul className={styles.grid}>
          {plans.map((plan, i) => (
            <li
              key={plan.id}
              className={styles.card}
              data-featured={plan.featured || undefined}
              data-reveal
              style={{ "--reveal-delay": `${i * 90}ms` } as React.CSSProperties}
            >
              <p className={styles.name}>
                {plan.name}
                {plan.tag && <> · {plan.tag}</>}
              </p>
              <p className={`display ${styles.data}`}>{plan.data}</p>
              <p className={styles.description}>{plan.description}</p>

              <div className={styles.footer}>
                <p className={`display ${styles.price}`}>{plan.price}</p>
                <a
                  href="#get-started"
                  className={`btn btn--sm ${styles.choose}`}
                  aria-label={`Choose the ${plan.name} plan`}
                >
                  Choose
                </a>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
