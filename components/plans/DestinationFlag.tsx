import Image from "next/image";
import { Globe } from "@/components/ui/icons";
import type { CatalogueEntry } from "@/lib/catalogue";
import styles from "@/styles/plans/destination-flag.module.css";

/** Flags shipped in /public/images/flags. */
const FLAGS = new Set([
  "ae", "al", "at", "ca", "ch", "de", "es", "eu", "fr", "gb", "it",
  "jp", "kr", "me", "mk", "mx", "pt", "rs", "th", "tr", "us", "xk",
]);

/** Each country's dominant flag colour, for the code discs ("CH" on red). */
const DISC: Record<string, string> = {
  ch: "#d52b1e", it: "#0f8a49", tr: "#e30a17", fr: "#1f4e9e", de: "#111111", es: "#c60b1e",
  us: "#3c3b6e", jp: "#bc002d", xk: "#244aa5", al: "#e41e20", gb: "#012169", ae: "#00843d",
  th: "#2d2a4a", pt: "#046a38", gr: "#0d5eaf", at: "#c8102e", hr: "#171796", nl: "#ae1c28",
  rs: "#0c4076", mk: "#d20000", me: "#c40308", eg: "#ce1126", ma: "#c1272d", ca: "#d80621",
  mx: "#006847", kr: "#0047a0", sg: "#ef3340", id: "#ce1126", vn: "#da251d", in: "#ff9933",
  my: "#010066", sa: "#006c35", qa: "#8a1538", jo: "#007a3d", br: "#009c3b", ar: "#74acdf",
  co: "#c9a800", pe: "#d91023", za: "#007749", ke: "#006600", tz: "#1eb53a", tn: "#e70013",
  au: "#012169", nz: "#00247d", eu: "#003399",
};

/**
 * A round destination badge. By default the flag image; with `withCode`, the
 * design's solid disc in the flag's colour with the country code on it.
 */
export function DestinationFlag({
  entry,
  className = "",
  withCode = false,
  size = 36,
}: {
  entry: Pick<CatalogueEntry, "kind" | "code" | "slug">;
  className?: string;
  withCode?: boolean;
  size?: number;
}) {
  const code =
    entry.kind === "country"
      ? entry.code.toLowerCase()
      : entry.slug === "europe-plus"
        ? "eu"
        : null;
  const showImage = code && !withCode && FLAGS.has(code);
  return (
    <span
      className={`${styles.flag} ${className}`}
      style={{ "--size": `${size}px`, background: code ? DISC[code] : undefined } as React.CSSProperties}
      aria-hidden="true"
    >
      {showImage && <Image src={`/images/flags/${code}.svg`} alt="" width={size} height={size} unoptimized />}
      {!code && <Globe width={size * 0.55} height={size * 0.55} />}
      {code && !showImage && <span className={styles.code}>{code.toUpperCase()}</span>}
    </span>
  );
}
