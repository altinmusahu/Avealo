import Image from "next/image";
import { CodeTile } from "@/components/ui/CodeTile";
import { Check, Plane } from "@/components/ui/icons";
import styles from "@/styles/marketing/brand-scene.module.css";

/**
 * Wireframe globe with the Avealo mark flying through it, a flight path and
 * three live-status cards. Sized with container units, so it scales with
 * whatever box it sits in (the hero today, the auth panels later).
 */
export function BrandScene() {
  return (
    <div className={styles.scene} aria-hidden="true">
      <span className={`${styles.cloud} ${styles.cloudLeft}`} />
      <span className={`${styles.cloud} ${styles.cloudRight}`} />

      <Globe />

      <svg className={styles.path} viewBox="0 0 920 420" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id="scene-path" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#8fcbff" stopOpacity="0" />
            <stop offset="0.35" stopColor="#8fcbff" stopOpacity="0.7" />
            <stop offset="1" stopColor="#1a6dff" />
          </linearGradient>
        </defs>
        <path d="M30 330 C 240 330, 420 260, 560 170 S 700 90, 760 70" fill="none" stroke="url(#scene-path)" strokeWidth="2.2" />
      </svg>
      <Plane className={styles.smallPlane} />

      <Image
        src="/brand/avealo-mark-lg.png"
        alt=""
        width={944}
        height={720}
        className={styles.mark}
        sizes="(max-width: 900px) 70vw, 420px"
        priority
      />

      <div className={`${styles.card} ${styles.cardTokyo}`}>
        <CodeTile code="HND" tone="navy" size="sm" />
        <span className={styles.cardText}>
          <strong>Tokyo</strong>
          <span>
            <i className={styles.dot} />
            Connected
          </span>
        </span>
      </div>

      <div className={`${styles.card} ${styles.cardData}`}>
        <svg className={styles.ring} viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="14" className={styles.ringTrack} />
          <circle cx="18" cy="18" r="14" className={styles.ringValue} strokeDasharray="88" strokeDashoffset="28" />
        </svg>
        <span className={styles.cardText}>
          <strong>3.2 GB left</strong>
          <span>Switzerland · 4 days</span>
        </span>
      </div>

      <div className={`${styles.card} ${styles.cardInstalled}`}>
        <span className={styles.checkTile}>
          <Check />
        </span>
        <span className={styles.cardText}>
          <strong>eSIM installed</strong>
          <span>Ready for take-off</span>
        </span>
      </div>
    </div>
  );
}

/** Meridians and parallels on a 400×400 canvas. */
function Globe() {
  const meridians = [180, 140, 90, 36];
  const parallels = [
    { y: 200, rx: 180, ry: 34 },
    { y: 120, rx: 158, ry: 26 },
    { y: 280, rx: 158, ry: 26 },
    { y: 56, rx: 100, ry: 14 },
    { y: 344, rx: 100, ry: 14 },
  ];
  return (
    <svg className={styles.globe} viewBox="0 0 400 400" focusable="false">
      <defs>
        <radialGradient id="scene-globe" cx="0.5" cy="0.45" r="0.55">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.7" stopColor="#eaf3ff" />
          <stop offset="1" stopColor="#d6e7ff" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="190" fill="url(#scene-globe)" />
      <g fill="none" stroke="#1a6dff" strokeOpacity="0.16" strokeWidth="1.2">
        <circle cx="200" cy="200" r="190" />
        {meridians.map((rx) => (
          <ellipse key={rx} cx="200" cy="200" rx={rx} ry="190" />
        ))}
        {parallels.map(({ y, rx, ry }) => (
          <ellipse key={y} cx="200" cy={y} rx={rx} ry={ry} />
        ))}
      </g>
    </svg>
  );
}
