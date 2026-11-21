import styles from "@/styles/marketing/why-avealo.module.css";

const STATS = [
  { value: "Global", label: "coverage varies by plan" },
  { value: "4G/5G", label: "on supported networks" },
  { value: "No SIM swap", label: "keep your regular SIM" },
  { value: "24/7", label: "support in English" },
];

export function WhyAvealo() {
  return (
    <section className={`container ${styles.section}`} aria-labelledby="why-title">
      <div className={styles.panel}>
        <div className={styles.copy}>
          <h2 id="why-title">
            Why choose <span>Avealo?</span>
          </h2>
          <p>Keep your regular SIM and use an eSIM for mobile data when you travel.</p>
        </div>
        <dl className={styles.stats}>
          {STATS.map((stat) => (
            <div key={stat.label} className={styles.stat}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
