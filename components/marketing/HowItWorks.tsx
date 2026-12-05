import { Link } from "@/lib/i18n/navigation";
import { ArrowRight } from "@/components/ui/icons";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/marketing/how-it-works.module.css";

const STEPS = [
  {
    title: "Choose your destination",
    body: "Find your destination and choose a data plan that fits your trip.",
  },
  {
    title: "Install your eSIM",
    body: "Follow the installation instructions to set up your eSIM before you travel.",
  },
  {
    title: "Connect when you arrive",
    body: "Activate your eSIM when needed and connect to a supported local network.",
  },
];

export function HowItWorks() {
  return (
    <section className={`container ${styles.section}`} id="how-it-works" aria-labelledby="how-title">
      <p className="eyebrow">How it works</p>
      <h2 id="how-title">Get connected in three steps</h2>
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
      <Link href={ROUTES.destinations} className={`btn btn--primary ${styles.cta}`}>
        Explore eSIM plans <ArrowRight />
      </Link>
    </section>
  );
}
