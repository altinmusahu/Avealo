"use client";

import { useId } from "react";
import styles from "@/styles/marketing/hero-scene.module.css";

/**
 * Stretches the peaks upward from the bottom edge (y = 1000 stays put), so they
 * rise behind the headline while their bases stay buried in the cloud bank.
 */
const RAISE = "matrix(1 0 0 1.6 0 -600)";

/** Moves the peaks and the cloud bank up together (negative is higher). */
const LIFT = "translate(0 -80)";

/**
 * Width of one cloud strip; the drift loop shifts the copies by exactly this.
 * The viewBox reaches 600 further left (x = -600) so that wide screens size the
 * scene by its height, which keeps the peaks behind the headline at any width.
 */
const W = 1440;

type Puff = { x: number; y: number; rx: number; ry: number };

/** Small seeded generator, so server and client draw identical clouds. */
function random(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function cloudStrip(seed: number, count: number, y: number, spread: number, rx: [number, number], ry: [number, number]): Puff[] {
  const next = random(seed);
  const step = W / count;
  const round = (n: number) => Math.round(n * 10) / 10;
  return Array.from({ length: count }, (_, i) => ({
    x: round(i * step + next() * step),
    y: round(y + (next() - 0.5) * spread),
    rx: round(rx[0] + next() * (rx[1] - rx[0])),
    ry: round(ry[0] + next() * (ry[1] - ry[0])),
  }));
}

const SKY_CLOUDS = cloudStrip(11, 9, 120, 170, [180, 300], [38, 70]);
const MID_CLOUDS = cloudStrip(23, 14, 745, 50, [110, 190], [38, 62]);
const BANK_SHADE = cloudStrip(37, 16, 840, 40, [120, 200], [50, 80]);
const BANK_FRONT = cloudStrip(53, 16, 915, 30, [130, 210], [40, 64]);
const BANK_CLOUDS = cloudStrip(41, 18, 828, 60, [110, 190], [46, 78]);

/** One seamless strip: a puff that crosses an edge is drawn again on the other side. */
function Puffs({ puffs, fill, dy = 0 }: { puffs: Puff[]; fill: string; dy?: number }) {
  return puffs.flatMap((p, i) =>
    [0, -W, W]
      .filter((offset) => offset === 0 || (offset < 0 ? p.x + p.rx > W : p.x - p.rx < 0))
      .map((offset) => (
        <ellipse key={`${i}:${offset}`} cx={p.x + offset} cy={p.y + dy} rx={p.rx} ry={p.ry} fill={fill} />
      )),
  );
}

/** Copies side by side, translated by −1440 in a loop. */
function Drift({ seconds, children }: { seconds: number; children: React.ReactNode }) {
  return (
    <g className={styles.drift} style={{ animationDuration: `${seconds}s` }}>
      {/* A third copy on the left fills the extra width wide screens see. */}
      <g transform={`translate(${-W} 0)`}>{children}</g>
      <g>{children}</g>
      <g transform={`translate(${W} 0)`}>{children}</g>
    </g>
  );
}

/**
 * The hero backdrop: a low sun, drifting clouds and two peaks rising out of a
 * cloud bank. It holds still under the cursor; only the clouds, sun and plane
 * move. Anchored bottom-right so the tall peak stays in frame on phones.
 */
export function HeroScene() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (name: string) => `${uid}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;


  return (
    <div className={styles.scene} aria-hidden="true">
      <svg
        className={styles.svg}
        viewBox="-600 0 2040 1000"
        preserveAspectRatio="xMaxYMax slice"
        focusable="false"
      >
        <defs>
          <radialGradient id={id("sun")}>
            <stop offset="0" stopColor="#fffaf0" />
            <stop offset="0.16" stopColor="#ffeedb" stopOpacity="0.95" />
            <stop offset="0.45" stopColor="#ffe0c4" stopOpacity="0.45" />
            <stop offset="1" stopColor="#ffd9c2" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id("haze")}>
            <stop offset="0" stopColor="#d9dcf6" stopOpacity="0.9" />
            <stop offset="1" stopColor="#d9dcf6" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id("puff")}>
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.55" stopColor="#ffffff" stopOpacity="0.85" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id("shade")}>
            <stop offset="0" stopColor="#d6d9f2" stopOpacity="0.95" />
            <stop offset="0.6" stopColor="#dfe2f6" stopOpacity="0.6" />
            <stop offset="1" stopColor="#e4e6f7" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id("ridge")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c7cbf0" />
            <stop offset="1" stopColor="#e7e9f8" />
          </linearGradient>
          <linearGradient id={id("leftLit")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a6abe6" />
            <stop offset="1" stopColor="#dcdff6" />
          </linearGradient>
          <linearGradient id={id("leftShade")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7178cd" />
            <stop offset="1" stopColor="#bfc3ee" />
          </linearGradient>
          <linearGradient id={id("rightLit")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7e86de" />
            <stop offset="1" stopColor="#b7bcee" />
          </linearGradient>
          <linearGradient id={id("rightShade")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#25307f" />
            <stop offset="0.45" stopColor="#3a46ad" />
            <stop offset="1" stopColor="#8d94de" />
          </linearGradient>
          <linearGradient id={id("snow")} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#e3e6fa" />
          </linearGradient>
          <linearGradient id={id("trail")} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id={id("fade")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f5f7fc" stopOpacity="0" />
            <stop offset="0.24" stopColor="#f5f7fc" />
            <stop offset="1" stopColor="#f5f7fc" />
          </linearGradient>
        </defs>

        {/* low sun, high clouds and a plane crossing the sky. The sky itself is the hero's background. */}
        <g className={styles.sky}>
          <circle className={styles.sun} cx="470" cy="90" r="270" fill={url("sun")} />
          <g opacity="0.75">
            <Drift seconds={160}>
              <Puffs puffs={SKY_CLOUDS} fill={url("puff")} />
            </Drift>
          </g>
          <g className={styles.plane}>
            <rect x="-150" y="-1" width="140" height="2" rx="1" fill={url("trail")} />
            <path
              d="M0 0 L-6 -1.6 L-12 -9 L-15.5 -9 L-11 -1.8 L-20 -1.6 L-23.5 -5 L-26 -5 L-24 0 L-26 5 L-23.5 5 L-20 1.6 L-11 1.8 L-15.5 9 L-12 9 L-6 1.6 Z"
              fill="#3b45a8"
              opacity="0.55"
            />
          </g>
        </g>

        {/* The whole landscape, lifted so the peaks rise behind the headline and
            the cloud bank rolls in behind the store badges. */}
        <g transform={LIFT}>
          {/* Far ridge behind a lavender haze. */}
          <g transform={RAISE}>
          <ellipse cx="560" cy="790" rx="1150" ry="190" fill={url("haze")} />
          <path
            d="M-600 790 L-520 758 L-430 798 L-330 740 L-240 780 L-140 748 L-60 792 L0 812 L80 770 L150 792 L240 736 L320 774 L410 748 L500 790 L600 752 L690 796 L790 748 L870 782 L950 740 L1030 778 L1120 728 L1210 768 L1300 716 L1380 750 L1440 730 L1440 1000 L-600 1000 Z"
            fill={url("ridge")}
            opacity="0.85"
          />
          </g>

          {/* The smaller peak on the left. */}
          <g transform={`translate(-150 0) ${RAISE}`}>
          <path
            d="M-290 1060 L-60 920 L60 850 L120 808 L170 776 L215 726 L250 694 L280 664 L303 642 L325 657 L350 690 L385 716 L420 746 L470 772 L520 802 L590 842 L660 884 L780 1060 Z"
            fill={url("leftLit")}
          />
          <path
            d="M303 642 L325 657 L350 690 L385 716 L420 746 L470 772 L520 802 L590 842 L660 884 L780 1060 L400 1060 L366 872 L340 772 L318 702 Z"
            fill={url("leftShade")}
          />
          <path
            d="M236 708 L250 694 L280 664 L303 642 L325 657 L350 690 L362 699 L345 704 L330 692 L318 716 L306 700 L292 722 L278 706 L262 724 L250 712 Z"
            fill={url("snow")}
          />
          </g>

          {/* Clouds drifting between the two peaks. */}
          <g opacity="0.9">
            <Drift seconds={110}>
              <Puffs puffs={MID_CLOUDS} fill={url("shade")} dy={14} />
              <Puffs puffs={MID_CLOUDS} fill={url("puff")} />
            </Drift>
          </g>

          {/* The tall peak on the right. */}
          <g transform={RAISE}>
          <path
            d="M700 1060 L740 1000 L840 916 L900 868 L950 830 L1000 792 L1030 770 L1060 742 L1090 702 L1120 652 L1150 602 L1180 560 L1205 530 L1222 514 L1240 528 L1265 560 L1290 600 L1320 648 L1360 698 L1400 736 L1440 764 L1520 800 L1520 1060 Z"
            fill={url("rightShade")}
          />
          <path
            d="M700 1060 L740 1000 L840 916 L900 868 L950 830 L1000 792 L1030 770 L1060 742 L1090 702 L1120 652 L1150 602 L1180 560 L1205 530 L1222 514 L1216 578 L1200 650 L1172 740 L1142 830 L1104 1060 Z"
            fill={url("rightLit")}
            opacity="0.9"
          />
          <path
            d="M1086 708 L1090 702 L1120 652 L1150 602 L1180 560 L1205 530 L1222 514 L1240 528 L1265 560 L1274 574 L1258 570 L1246 556 L1236 584 L1224 566 L1214 596 L1202 584 L1190 612 L1172 606 L1156 646 L1138 652 L1118 694 L1100 700 Z"
            fill={url("snow")}
          />
          <path
            d="M1222 514 L1216 578 L1200 650 L1172 740 L1142 830"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.35"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeLinecap="round"
          />
          </g>

          {/* The cloud bank the peaks rise out of. */}
          <Drift seconds={80}>
            <Puffs puffs={BANK_SHADE} fill={url("shade")} />
            <Puffs puffs={BANK_CLOUDS} fill={url("puff")} />
            <Puffs puffs={BANK_FRONT} fill={url("shade")} dy={-12} />
            <Puffs puffs={BANK_FRONT} fill={url("puff")} />
          </Drift>
        </g>

        {/* Fills the space under the lifted cloud bank and fades into the page. */}
        <rect x="-700" y="790" width="2240" height="270" fill={url("fade")} />
      </svg>
    </div>
  );
}
