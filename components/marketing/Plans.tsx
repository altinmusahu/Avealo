import Link from "next/link";
import { plans } from "@/lib/content";
import styles from "@/styles/marketing/plans.module.css";

export function Plans() {
  return (
    <section className={`container ${styles.section}`} id="plans" aria-labelledby="plans-title">
      <header className={styles.header} data-reveal>
        <p className="eyebrow">Plans</p>
        <h2 id="plans-title" className={`display ${styles.title}`}>
          Pick your <span className="accent">flight plan.</span>
        </h2>
      </header>

      <ul className={styles.grid}>
        {plans.map((plan, index) => (
          <li
            key={plan.id}
            className={styles.card}
            data-featured={plan.featured || undefined}
            data-reveal
            style={{ "--reveal-delay": `${index * 90}ms` } as React.CSSProperties}
          >
            <p className={styles.name}>
              {plan.name}
              {plan.tag && ` · ${plan.tag}`}
            </p>
            <p className={`display ${styles.data}`}>{plan.data}</p>
            <p className={styles.description}>{plan.description}</p>
            <div className={styles.footer}>
              <span className={styles.price}>{plan.price}</span>
              <Link href={`/sign-up?plan=${plan.id}`} className={`btn btn--sm ${styles.choose}`}>
                Choose
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
