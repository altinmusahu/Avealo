import Link from "next/link";
import { CodeTile } from "@/components/ui/CodeTile";
import { Clock, Handset, Plus, Wifi } from "@/components/ui/icons";
import { toneFor, type CatalogueEntry } from "@/lib/catalogue";
import styles from "@/styles/plans/plan-detail.module.css";
import { esimPath } from "@/lib/routes";

/** Where validity starts: the country itself, or "your destination" for multi-country plans. */
const placeOf = (entry: CatalogueEntry) => (entry.kind === "country" ? entry.name : "your destination");

export function IncludedSection({ entry }: { entry: CatalogueEntry }) {
  const items = [
    { icon: <Handset />, title: "Keep your number", body: "Your home SIM stays on for calls and texts." },
    { icon: <Wifi />, title: "Share with hotspot", body: "Connect your laptop or a travel buddy." },
    { icon: <Plus />, title: "Top up anytime", body: "Add data to the same eSIM in a few taps." },
    {
      icon: <Clock />,
      title: "Starts when you land",
      body: `Validity begins on first connection in ${placeOf(entry)}.`,
    },
  ];

  return (
    <section className={styles.section} aria-labelledby="included-title" data-reveal>
      <h2 id="included-title" className={`display ${styles.sectionTitle}`}>
        What’s <span className="accent">included</span>
      </h2>
      <ul className={styles.included}>
        {items.map((item) => (
          <li key={item.title} className={styles.includedCard}>
            <span className={styles.includedIcon} aria-hidden="true">
              {item.icon}
            </span>
            <strong>{item.title}</strong>
            <span>{item.body}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CoverageAndSteps({ entry }: { entry: CatalogueEntry }) {
  const pins = entry.pins ?? [{ name: entry.name, x: 50, y: 50 }];

  return (
    <section className={`${styles.section} ${styles.coverage}`} aria-labelledby="steps-title" data-reveal>
      <figure className={styles.map}>
        {pins.map((pin) => (
          <span key={pin.name} className={styles.pin} style={{ left: `${pin.x}%`, top: `${pin.y}%` }}>
            <i aria-hidden="true" />
            <span className={styles.pinLabel}>{pin.name}</span>
          </span>
        ))}
        {/* Swap the dotted placeholder for the provider's real coverage map. */}
        <figcaption className={styles.mapCaption}>Coverage map: [ADD PROVIDER MAP]</figcaption>
      </figure>

      <div>
        <p className="eyebrow">Install in 3 steps</p>
        <h2 id="steps-title" className={`display ${styles.sectionTitle}`}>
          Ready before <span className="accent">take-off.</span>
        </h2>
        <ol className={styles.steps}>
          <li>
            <strong>Buy your plan</strong>
            <span>Your QR code arrives instantly by email and in the app.</span>
          </li>
          <li>
            <strong>Scan it at home</strong>
            <span>On Wi‑Fi, before you fly. It takes under a minute.</span>
          </li>
          <li>
            <strong>Switch on in {placeOf(entry)}</strong>
            <span>Select Avealo for mobile data and turn on roaming for that line.</span>
          </li>
        </ol>
      </div>
    </section>
  );
}

export function RelatedPlans({ entries }: { entries: CatalogueEntry[] }) {
  return (
    <section className={styles.section} aria-labelledby="related-title">
      <h2 id="related-title" className={styles.relatedTitle}>
        Travelling further?
      </h2>
      <ul className={styles.related}>
        {entries.map((entry) => (
          <li key={entry.slug}>
            <Link href={esimPath(entry.slug)} className={styles.relatedCard}>
              <CodeTile code={entry.code} tone={toneFor(entry)} size="sm" />
              <span className={styles.relatedText}>
                <strong>
                  {entry.name}
                  {entry.kind === "super" && " super plan"}
                </strong>
                <span>
                  {entry.countryCount ? `${entry.countryCount} countries · ` : ""}from {entry.priceFrom}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
