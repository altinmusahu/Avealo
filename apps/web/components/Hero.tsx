import { ArrowRight, PaperPlane } from "./icons";
import styles from "./Hero.module.css";

const chips = [
  { code: "PRN", city: "Pristina", tone: "sea", position: styles.chipPrn },
  { code: "ZRH", city: "Zürich", tone: "red", position: styles.chipZrh },
  { code: "HND", city: "Tokyo", tone: "ink", position: styles.chipHnd },
] as const;

export function Hero() {
  return (
    <section className={styles.hero} id="top" aria-labelledby="hero-title">
      <div className={styles.glow} aria-hidden="true" />

      <div className={`container ${styles.copy}`}>
        <p className={styles.badge}>
          <span className={styles.pulse} aria-hidden="true" />
          Travel data that’s ready before you are
        </p>

        <h1 id="hero-title" className={styles.title}>
          <span className="display">
            Land
            <br />
            anywhere.
          </span>
          <span className={`serif ${styles.titleSerif}`}>be online instantly.</span>
        </h1>

        <p className={styles.lede}>
          Route66 eSIM puts local mobile data on your phone before the wheels touch the runway. No
          plastic SIMs, no shop queues, no roaming surprises.
        </p>

        <div className={styles.actions}>
          <a href="#destinations" className="btn btn--red">
            Find my destination
            <ArrowRight />
          </a>
          <a href="#how-it-works" className="btn">
            See how it works
          </a>
        </div>
      </div>

      <div className={styles.stage}>
        <div className={styles.floor} aria-hidden="true" />

        <div className={styles.scene}>
          <span className={`${styles.cloud} ${styles.cloudLeft}`} aria-hidden="true" />
          <span className={`${styles.cloud} ${styles.cloudRight}`} aria-hidden="true" />

          <RoadArt />

          <div className={styles.sixty} aria-hidden="true">
            <span className={styles.sixtyBack}>66</span>
            <span className={styles.sixtyFront}>66</span>
          </div>

          <PaperPlane className={`${styles.plane} ${styles.planeA}`} />
          <PaperPlane className={`${styles.plane} ${styles.planeB}`} />

          <ul className={styles.chips} aria-label="Live connections">
            {chips.map((chip) => (
              <li key={chip.code} className={`${styles.chip} ${chip.position}`}>
                <span className={styles.chipCode} data-tone={chip.tone}>
                  {chip.code}
                </span>
                <span className={styles.chipText}>
                  <strong>{chip.city}</strong>
                  <span>
                    <i className={styles.dot} aria-hidden="true" />
                    Connected
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Retro sun sinking into the road. Drawn on a 920×400 canvas. */
function RoadArt() {
  const road = "300,212 620,212 730,400 190,400";

  return (
    <svg className={styles.art} viewBox="0 0 920 400" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="r66-sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f29d6b" />
          <stop offset="0.45" stopColor="#e1613d" />
          <stop offset="1" stopColor="#b3241d" />
        </linearGradient>
        <linearGradient id="r66-asphalt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a1612" stopOpacity="0" />
          <stop offset="0.28" stopColor="#2b1a17" stopOpacity="0.9" />
          <stop offset="0.5" stopColor="#231f1d" />
          <stop offset="1" stopColor="#1c1917" />
        </linearGradient>
        <linearGradient id="r66-shoulder" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#f6eee6" />
        </linearGradient>
        <mask id="r66-cuts">
          <rect width="920" height="400" fill="#fff" />
          <rect y="186" width="920" height="12" fill="#000" />
          <rect y="226" width="920" height="7" fill="#000" />
          <rect y="252" width="920" height="10" fill="#000" />
          <rect y="283" width="920" height="13" fill="#000" />
          <rect y="320" width="920" height="16" fill="#000" />
        </mask>
        <clipPath id="r66-sun-clip">
          <rect width="920" height="212" />
          <polygon points={road} />
        </clipPath>
        <filter id="r66-blur" x="-20%" y="-200%" width="140%" height="500%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>

      <ellipse
        cx="460"
        cy="194"
        rx="330"
        ry="10"
        fill="#fff"
        opacity="0.85"
        filter="url(#r66-blur)"
      />

      <polygon points="292,212 628,212 748,400 172,400" fill="url(#r66-shoulder)" />

      <g clipPath="url(#r66-sun-clip)">
        <circle cx="460" cy="180" r="180" fill="url(#r66-sun)" mask="url(#r66-cuts)" />
      </g>

      <polygon points={road} fill="url(#r66-asphalt)" />

      <g fill="#f2bf4b">
        <polygon points="457,222 463,222 464,240 456,240" opacity="0.5" />
        <polygon points="455,258 465,258 467,284 453,284" opacity="0.85" />
        <polygon points="452,312 468,312 471,362 449,362" />
      </g>
    </svg>
  );
}
