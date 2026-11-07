import Link from "next/link";
import { ROUTES } from "@/lib/routes";
import styles from "@/styles/marketing/home-faq.module.css";

const QUESTIONS = [
  {
    question: "Is my phone eSIM compatible?",
    answer: (
      <>
        Most iPhones from XS onwards, Google Pixel 3+ and Samsung Galaxy S20+ support eSIM. Check the full list on our{" "}
        <Link href={ROUTES.devices}>compatible devices</Link> page.
      </>
    ),
  },
  {
    question: "When should I install my eSIM?",
    answer: "Install it before you leave, while you have Wi‑Fi. Your plan only starts when it connects at your destination.",
  },
  {
    question: "Can I keep my own number?",
    answer: "Yes. Your main SIM stays on for calls and SMS, and WhatsApp keeps working with your usual number.",
  },
  {
    question: "What if I run out of data?",
    answer: "Top up in the app in seconds. No new QR code needed.",
  },
];

export function HomeFaq() {
  return (
    <section className={`container ${styles.section}`} id="faq" aria-labelledby="faq-title">
      <div className={styles.intro}>
        <h2 id="faq-title">Frequently Asked Questions</h2>
        <p>Can’t find it here? Our team replies in minutes.</p>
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
