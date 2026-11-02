import { qrModules } from "@/lib/pattern";
import { Check, Search } from "./icons";
import styles from "./Phone.module.css";

const QR = qrModules("route66");

const picks = [
  { code: "ZRH", city: "Zürich", tone: "red" },
  { code: "HND", city: "Tokyo", tone: "ink" },
  { code: "LIS", city: "Lisbon", tone: "sea" },
] as const;

/** Phone mock-up whose screen follows the active "how it works" step. */
export function Phone({ step }: { step: number }) {
  return (
    <div className={styles.phone} aria-hidden="true">
      <div className={styles.frame}>
        <div className={styles.island} />
        <div className={styles.screen}>
          <Screen active={step === 0}>
            <p className={styles.kicker}>Where are you flying?</p>
            <div className={styles.search}>
              <Search />
              Zür
              <span className={styles.caret} />
            </div>
            <ul className={styles.list}>
              {picks.map((pick, i) => (
                <li key={pick.code} data-selected={i === 0 || undefined}>
                  <span className={styles.code} data-tone={pick.tone}>
                    {pick.code}
                  </span>
                  <span className={styles.listCity}>{pick.city}</span>
                  <span className={styles.listData}>[X] GB</span>
                </li>
              ))}
            </ul>
          </Screen>

          <Screen active={step === 1}>
            <div className={styles.qr}>
              <svg viewBox={`0 0 ${QR.length} ${QR.length}`} shapeRendering="crispEdges">
                {QR.flatMap((row, y) =>
                  row.map((on, x) =>
                    on ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null,
                  ),
                )}
              </svg>
              <span className={styles.scanLine} />
            </div>
            <p className={`serif ${styles.headline}`}>Scan once</p>
            <p className={styles.sub}>At home, on Wi‑Fi</p>
          </Screen>

          <Screen active={step === 2}>
            <div className={styles.check}>
              <Check />
            </div>
            <p className={`serif ${styles.headline}`}>You’re online</p>
            <p className={styles.sub}>Welcome to Zürich</p>
          </Screen>
        </div>
      </div>
    </div>
  );
}

function Screen({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <div className={styles.view} data-active={active || undefined}>
      {children}
    </div>
  );
}
