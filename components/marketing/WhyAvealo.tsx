import { rich } from "@/lib/i18n/format";
import { getMessages } from "@/lib/i18n/server";
import styles from "@/styles/marketing/why-avealo.module.css";

export async function WhyAvealo() {
  const t = (await getMessages()).home.why;
  return (
    <section className={`container ${styles.section}`} aria-labelledby="why-title">
      <div className={styles.panel}>
        <div className={styles.copy}>
          <h2 id="why-title">{rich(t.title, { accent: (text) => <span>{text}</span> })}</h2>
          <p>{t.lead}</p>
        </div>
        <dl className={styles.stats}>
          {t.stats.map((stat) => (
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
