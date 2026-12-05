import { Link } from "@/lib/i18n/navigation";
import styles from "@/styles/marketing/final-cta.module.css";
import { ROUTES } from "@/lib/routes";

const ROUTE = "M-20,250 C200,60 380,270 600,150 S900,30 1230,60";

export function FinalCta() {
  return (
    <section className={styles.section} aria-labelledby="cta-title">
      <svg
        className={styles.route}
        viewBox="0 0 1200 300"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cta-trail" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="0.45" stopColor="#8fd0ff" />
            <stop offset="1" stopColor="#34434b" />
          </linearGradient>
        </defs>
        {/* Faint dotted route, with a bold trail that draws itself along it. */}
        <path
          d={ROUTE}
          className={styles.dots}
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={ROUTE}
          className={styles.trail}
          pathLength={1}
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div className={`container ${styles.inner}`} data-reveal>
        <h2 id="cta-title" className={`display ${styles.title}`}>
          Your next trip is
          <br />
          <span className="accent">already connected.</span>
        </h2>
        <p className={styles.lede}>
          Install tonight. Land tomorrow. Be online before the seatbelt sign
          goes off.
        </p>
        <Link
          href={ROUTES.destinations}
          className={`btn btn--primary ${styles.cta}`}
        >
          Get your eSIM
        </Link>
      </div>
    </section>
  );
}
