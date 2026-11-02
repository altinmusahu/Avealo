"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { destinations } from "@/lib/content";
import { BoardingPass } from "./BoardingPass";
import styles from "./Destinations.module.css";

// Fan geometry by distance from the centre card: horizontal spread (in card
// widths), drop, and tilt. Hand-tuned to match the design's hand-of-cards.
const FAN = [
  { spread: 0, drop: 0, tilt: 0 },
  { spread: 0.84, drop: 14, tilt: 5 },
  { spread: 1.6, drop: 44, tilt: 14 },
  { spread: 2.3, drop: 90, tilt: 22 },
];
const FAN_EDGE = { spread: 2.3, drop: 90, tilt: 22 };

export function Destinations() {
  const [active, setActive] = useState(Math.floor(destinations.length / 2));
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent) => {
    const keys: Record<string, number> = {
      ArrowRight: active + 1,
      ArrowDown: active + 1,
      ArrowLeft: active - 1,
      ArrowUp: active - 1,
      Home: 0,
      End: destinations.length - 1,
    };
    const target = keys[e.key];
    if (target === undefined) return;
    e.preventDefault();
    const next = Math.min(destinations.length - 1, Math.max(0, target));
    setActive(next);
    buttons.current[next]?.focus();
  };

  const current = destinations[active];
  if (!current) return null;

  return (
    <section className={styles.section} id="destinations" aria-labelledby="destinations-title">
      <div className="container">
        <header className={styles.header} data-reveal>
          <p className="eyebrow">Destinations</p>
          <h2 id="destinations-title" className={styles.title}>
            <span className="display">Where to </span>
            <span className={`serif ${styles.accent}`}>next?</span>
          </h2>
          <p className={styles.lede}>
            Pick a boarding pass. Each one is a data plan for the country you’re landing in.
          </p>
        </header>
      </div>

      <div
        className={styles.fan}
        role="radiogroup"
        aria-label="Destinations — use arrow keys to browse"
        onKeyDown={onKeyDown}
        data-reveal
      >
        {destinations.map((destination, i) => {
          const offset = i - active;
          const distance = Math.abs(offset);
          const { spread, drop, tilt } = FAN[distance] ?? FAN_EDGE;
          const side = Math.sign(offset);
          const isActive = offset === 0;

          return (
            <button
              key={destination.code}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isActive}
              aria-label={`${destination.city} (${destination.code}), ${destination.data}, valid ${destination.validity}`}
              tabIndex={isActive ? 0 : -1}
              className={styles.slot}
              data-active={isActive || undefined}
              style={
                {
                  "--x": side * spread,
                  "--y": `${drop}px`,
                  "--r": `${side * tilt}deg`,
                  zIndex: 10 - distance,
                } as React.CSSProperties
              }
              onClick={() => setActive(i)}
            >
              <span className={styles.lift}>
                <BoardingPass destination={destination} />
              </span>
            </button>
          );
        })}
      </div>

      <p className={styles.status} aria-live="polite">
        <span className={styles.statusCode}>{current.code}</span>
        {current.city} · {current.data} · {current.validity}
      </p>
    </section>
  );
}
