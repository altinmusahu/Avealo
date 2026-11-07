import styles from "@/styles/marketing/why-avealo.module.css";

const STATS = [
  { value: "190+", label: "countries and regions" },
  { value: "4G/5G", label: "on top local networks" },
  { value: "2 min", label: "average setup time" },
  { value: "24/7", label: "support in English" },
];

export function WhyAvealo() {
  return (
    <section className={`container ${styles.section}`} aria-labelledby="why-title">
      <div className={styles.panel}>
        <div className={styles.copy}>
          <h2 id="why-title">
            Why travelers pick <span>Avealo.</span>
          </h2>
          <p>One app for every trip. Keep your WhatsApp number, top up anytime and never pay roaming again.</p>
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
