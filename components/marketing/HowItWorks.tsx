import styles from "@/styles/marketing/how-it-works.module.css";

const STEPS = [
  {
    title: "Choose your destination",
    body: "Search a country, region or go global and pick the data you need.",
  },
  {
    title: "Scan the QR code",
    body: "Install your eSIM in under two minutes. Do it at home before you fly.",
  },
  {
    title: "Land and connect",
    body: "Switch on data roaming when you arrive. You’re online on 4G/5G.",
  },
];

export function HowItWorks() {
  return (
    <section className={`container ${styles.section}`} id="how-it-works" aria-labelledby="how-title">
      <p className="eyebrow">How it works</p>
      <h2 id="how-title">Online in three simple steps</h2>
      <ol className={styles.steps}>
        {STEPS.map((step, index) => (
          <li key={step.title} className={styles.step} data-reveal style={{ "--reveal-delay": `${index * 90}ms` } as React.CSSProperties}>
            <span className={styles.number} aria-hidden="true">
              {index + 1}
            </span>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
