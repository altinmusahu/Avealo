import { formatMoney } from "@/lib/format";
import styles from "@/styles/admin/overview.module.css";

type Point = { date: string; current: number; previous: number };

const W = 640;
const H = 220;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-10-04" → "4 Oct" */
function shortDate(iso: string) {
  const [, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

/**
 * Daily net revenue, this period (solid, filled) against the previous one
 * (dashed). Server-rendered SVG; strokes don't scale with the stretched box.
 */
export function RevenueChart({ points, currency }: { points: Point[]; currency: string }) {
  const max = Math.max(1, ...points.flatMap((p) => [p.current, p.previous]));
  const x = (i: number) => (points.length <= 1 ? W / 2 : (i / (points.length - 1)) * W);
  const y = (v: number) => H - (Math.max(0, v) / max) * H * 0.88;
  const line = (key: "current" | "previous") => points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(" ");

  const totalNow = points.reduce((sum, p) => sum + p.current, 0);
  const totalBefore = points.reduce((sum, p) => sum + p.previous, 0);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * (points.length - 1)));

  return (
    <figure className={styles.chart}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Net revenue ${formatMoney(totalNow, currency)} this period against ${formatMoney(totalBefore, currency)} in the previous period`}
      >
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} className={styles.grid} vectorEffect="non-scaling-stroke" />
        ))}
        <path d={`${line("current")} L${W},${H} L0,${H} Z`} className={styles.area} />
        <path d={line("previous")} className={styles.previous} vectorEffect="non-scaling-stroke" />
        <path d={line("current")} className={styles.current} vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className={styles.axis}>
        {[...new Set(ticks)].map((i) => (
          <span key={i}>{points[i] ? shortDate(points[i].date) : ""}</span>
        ))}
      </figcaption>
    </figure>
  );
}
