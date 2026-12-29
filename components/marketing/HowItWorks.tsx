import { Link } from "@/lib/i18n/navigation";
import { ArrowRight } from "@/components/ui/icons";
import { getMessages } from "@/lib/i18n/server";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/marketing/how-it-works.module.css";

export async function HowItWorks() {
  const t = (await getMessages()).home.howItWorks;
  return (
    <section className={`container ${styles.section}`} id="how-it-works" aria-labelledby="how-title">
      <p className="eyebrow">{t.eyebrow}</p>
      <h2 id="how-title">{t.title}</h2>
      <ol className={styles.steps}>
        {t.steps.map((step, index) => (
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
        {t.cta} <ArrowRight />
      </Link>
    </section>
  );
}
