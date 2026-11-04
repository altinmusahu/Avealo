import Link from "next/link";
import styles from "@/styles/marketing/final-cta.module.css";

export function FinalCta() {
  return (
    <section className={styles.section} aria-labelledby="cta-title">
      <svg className={styles.route} viewBox="0 0 1200 160" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M0 120 C 200 100, 380 140, 560 110 S 820 30, 1200 50"
          fill="none"
          stroke="#8fc4ff"
          strokeWidth="2"
          strokeDasharray="6 8"
        />
        <path d="M180 108 C 330 100, 440 140, 560 110 S 720 50, 820 30" fill="none" stroke="#5aa8ff" strokeWidth="2.5" />
      </svg>

      <div className={`container ${styles.inner}`} data-reveal>
        <h2 id="cta-title" className={`display ${styles.title}`}>
          Your next trip is
          <br />
          <span className="accent">already connected.</span>
        </h2>
        <p className={styles.lede}>Install tonight. Land tomorrow. Be online before the seatbelt sign goes off.</p>
        <Link href="/plans" className={`btn btn--primary ${styles.cta}`}>
          Get your eSIM
        </Link>
      </div>
    </section>
  );
}
