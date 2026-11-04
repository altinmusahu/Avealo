import { Globe, PlaneLanding, QrCode } from "@/components/ui/icons";
import { steps, type Step } from "@/lib/content";
import styles from "@/styles/marketing/how-it-works.module.css";

const ICONS: Record<Step["icon"], React.ReactNode> = {
  globe: <Globe />,
  qr: <QrCode width={20} height={20} />,
  landing: <PlaneLanding />,
};

export function HowItWorks() {
  return (
    <section className={`container ${styles.section}`} id="how-it-works" aria-labelledby="how-title">
      <header className={styles.header} data-reveal>
        <div>
          <p className="eyebrow">How it works</p>
          <h2 id="how-title" className={`display ${styles.title}`}>
            Three taps.
            <br />
            <span className="accent">Zero SIM pins.</span>
          </h2>
        </div>
        <p className={styles.lede}>
          Your physical SIM stays where it is. Avealo runs alongside it as a second line for data, so
          your number keeps working for calls and texts.
        </p>
      </header>

      <ol className={styles.steps}>
        {steps.map((step, index) => (
          <li
            key={step.title}
            className={styles.step}
            data-reveal
            style={{ "--reveal-delay": `${index * 90}ms` } as React.CSSProperties}
          >
            <span className={styles.number} aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className={styles.icon} data-dark={step.icon === "qr" || undefined} aria-hidden="true">
              {ICONS[step.icon]}
            </span>
            <h3 className={styles.stepTitle}>{step.title}</h3>
            <p className={styles.stepBody}>{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
