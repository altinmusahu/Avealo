import type { Destination } from "@/lib/content";
import { barcode } from "@/lib/pattern";
import styles from "./BoardingPass.module.css";

export function BoardingPass({ destination }: { destination: Destination }) {
  const { code, city, data, validity, theme } = destination;
  const { bars, width } = barcode(code);

  return (
    <article className={styles.pass} data-theme={theme}>
      <header className={styles.stub}>
        <span className={styles.label}>Boarding pass</span>
        <span className={styles.code}>{code}</span>
        <span className={styles.city}>{city}</span>
      </header>

      <div className={styles.body}>
        <dl className={styles.meta}>
          <div>
            <dt>Data</dt>
            <dd>{data}</dd>
          </div>
          <div>
            <dt>Valid</dt>
            <dd>{validity}</dd>
          </div>
        </dl>

        <svg
          className={styles.barcode}
          viewBox={`0 0 ${width} 30`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {bars.map((bar) => (
            <rect key={bar.x} x={bar.x} width={bar.width} height="30" />
          ))}
        </svg>
      </div>
    </article>
  );
}
