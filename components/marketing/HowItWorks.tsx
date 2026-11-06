import { Check, Globe, QrCode } from "@/components/ui/icons";
import styles from "@/styles/marketing/how-it-works.module.css";
const STEPS = [
  {
    title: "Choose a plan",
    body: "Pick your destination and data package.",
    icon: <Globe />,
  },
  {
    title: "Install your eSIM",
    body: "Scan the QR code and set it up in minutes.",
    icon: <QrCode />,
  },
  {
    title: "Stay connected",
    body: "Enjoy fast, reliable data wherever you go.",
    icon: <Check />,
  },
];
export function HowItWorks() {
  return (
    <section
      className={`container ${styles.section}`}
      id="how-it-works"
      aria-labelledby="how-title"
    >
      <h2 id="how-title">Get your eSIM in 3 simple steps</h2>
      <ol className={styles.steps}>
        {STEPS.map((step, index) => (
          <li key={step.title} className={styles.step}>
            <span className={styles.icon} aria-hidden="true">
              {step.icon}
            </span>
            <div>
              <h3>
                {index + 1}. {step.title}
              </h3>
              <p>{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
