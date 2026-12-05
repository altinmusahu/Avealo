import { Link } from "@/lib/i18n/navigation";
import { TRAVEL_FAQ } from "@/lib/help";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/marketing/home-faq.module.css";

const QUESTIONS = [
  {
    question: "Is my phone eSIM compatible?",
    answer: (
      <>
        Your phone must support eSIM and be carrier-unlocked. Compatibility varies by model and region. Check our{" "}
        <Link href={ROUTES.devices}>compatible devices list</Link> before purchasing.
      </>
    ),
  },
  TRAVEL_FAQ.installation,
  TRAVEL_FAQ.keepNumber,
  TRAVEL_FAQ.dataRunsOut,
];

export function HomeFaq() {
  return (
    <section className={`container ${styles.section}`} id="faq" aria-labelledby="faq-title">
      <div className={styles.intro}>
        <h2 id="faq-title">Frequently Asked Questions</h2>
        <Link href={ROUTES.faq} className={styles.contact}>
          See all FAQs →
        </Link>
      </div>
      <div className={styles.list}>
        {QUESTIONS.map((item, index) => (
          <details key={item.question} name="home-faq" className={styles.item} open={index === 0}>
            <summary>
              {item.question}
              <span className={styles.toggle} aria-hidden="true" />
            </summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
