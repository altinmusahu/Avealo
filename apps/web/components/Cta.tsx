import styles from "./Cta.module.css";

export function Cta() {
  return (
    <section className={styles.section} id="get-started" aria-labelledby="cta-title">
      <div className="container">
        <div className={styles.card} data-reveal>
          <svg
            className={styles.route}
            viewBox="0 0 800 300"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0 132C88 74 170 56 250 60s150 30 200-4S560-12 640 18s108 128 160 34" />
          </svg>
          <div className={styles.sun} aria-hidden="true" />
          <div className={styles.stripes} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>

          <div className={styles.content}>
            <h2 id="cta-title" className={styles.title}>
              <span className="display">Your route</span>
              <span className="serif">starts here.</span>
            </h2>
            <p className={styles.lede}>
              Install tonight. Land tomorrow. Be online before the seatbelt sign goes off.
            </p>
            <a href="#plans" className={`btn ${styles.button}`}>
              Get your eSIM
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
