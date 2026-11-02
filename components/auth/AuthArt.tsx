import { BoardingPass } from "@/components/BoardingPass";
import styles from "./AuthArt.module.css";

/** Red panel for the log-in screen: striped sunset, the big 66, two live routes. */
export function LoginArt() {
  return (
    <>
      <div className={styles.loginStage} aria-hidden="true">
        <StripedSun id="login-sun" from="#f7b593" to="#d9614c" className={styles.loginSun} />
        <div className={styles.sixty}>
          <span className={styles.sixtyBack}>66</span>
          <span className={styles.sixtyFront}>66</span>
        </div>
        <RouteChip code="PRN" city="Pristina" tone="sea" className={styles.chipPrn} />
        <RouteChip code="HND" city="Tokyo" tone="ink" className={styles.chipHnd} />
      </div>

      <div className={styles.copy}>
        <h2 className={styles.headline}>
          <span className="display">Welcome back,</span>
          <span className="serif">traveler.</span>
        </h2>
        <p className={styles.lede}>Your eSIMs, top-ups and receipts, all in one place.</p>
      </div>
    </>
  );
}

/** Peach panel for sign-up: setting sun and a pair of boarding passes. */
export function SignUpArt() {
  return (
    <>
      <div className={styles.signUpStage} aria-hidden="true">
        <StripedSun id="signup-sun" from="#ef8e66" to="#d3473a" className={styles.signUpSun} />
        <div className={styles.passes}>
          <div className={`${styles.pass} ${styles.passBack}`}>
            <BoardingPass
              destination={{ code: "HND", city: "Tokyo", data: "10 GB", validity: "30 days", theme: "ink" }}
            />
          </div>
          <div className={`${styles.pass} ${styles.passFront}`}>
            <BoardingPass
              destination={{ code: "ZRH", city: "Zürich", data: "5 GB", validity: "30 days", theme: "red" }}
            />
          </div>
        </div>
      </div>

      <div className={styles.copy}>
        <h2 className={`${styles.headline} ${styles.headlineInk}`}>
          <span className="display">Your first route</span>
          <span className="serif">starts here.</span>
        </h2>
        <p className={`${styles.lede} ${styles.ledeInk}`}>
          One account for every trip: buy, install and top up from the web or the app.
        </p>
      </div>
    </>
  );
}

function StripedSun({
  id,
  from,
  to,
  className,
}: {
  id: string;
  from: string;
  to: string;
  className: string;
}) {
  return (
    <svg className={className} viewBox="0 0 400 400" focusable="false">
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        {/* Bands get thicker towards the horizon, like a retro sunset. */}
        <mask id={`${id}-cuts`}>
          <rect width="400" height="400" fill="#fff" />
          <rect y="196" width="400" height="8" fill="#000" />
          <rect y="232" width="400" height="12" fill="#000" />
          <rect y="270" width="400" height="16" fill="#000" />
          <rect y="310" width="400" height="22" fill="#000" />
          <rect y="352" width="400" height="60" fill="#000" />
        </mask>
      </defs>
      <circle cx="200" cy="200" r="200" fill={`url(#${id}-fill)`} mask={`url(#${id}-cuts)`} />
    </svg>
  );
}

function RouteChip({
  code,
  city,
  tone,
  className,
}: {
  code: string;
  city: string;
  tone: "sea" | "ink";
  className: string;
}) {
  return (
    <span className={`${styles.chip} ${className}`}>
      <span className={styles.chipCode} data-tone={tone}>
        {code}
      </span>
      <strong>{city}</strong>
      <i className={styles.dot} />
    </span>
  );
}
