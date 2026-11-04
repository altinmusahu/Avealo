import Link from "next/link";
import { QrCode } from "@/components/ui/icons";
import type { EsimSummary } from "@/lib/account/types";
import { daysUntil, describePlan, formatDateTime, formatGb } from "@/lib/format";
import { Badge } from "@/components/ui/Badge";
import styles from "@/styles/account/esim-cards.module.css";

export function EsimCard({ esim }: { esim: EsimSummary }) {
  switch (esim.status) {
    case "ACTIVE":
      return <ActiveEsimCard esim={esim} />;
    case "READY":
      return <ReadyEsimCard esim={esim} />;
    case "PROVISIONING":
      return <ProvisioningEsimCard esim={esim} />;
    default:
      return null; // Depleted / expired eSIMs live on the "My eSIMs" page.
  }
}

/** The headline card: the eSIM in use right now, with its data ring. */
function ActiveEsimCard({ esim }: { esim: EsimSummary }) {
  const { dataTotalMb, dataUsedMb, expiresAt } = esim;
  const leftMb = dataTotalMb === null ? null : Math.max(0, dataTotalMb - dataUsedMb);
  const daysLeft = expiresAt ? daysUntil(expiresAt) : null;

  return (
    <article className={`${styles.card} ${styles.active}`} aria-labelledby={`${esim.id}-title`}>
      <div className={styles.activeTop}>
        <div>
          <p className={styles.activeEyebrow}>
            <i className={styles.liveDot} aria-hidden="true" />
            Active
          </p>
          <h2 id={`${esim.id}-title`} className={`display ${styles.activeCountry}`}>
            {esim.countryName}
          </h2>
          <p className={styles.activePlan}>
            {describePlan(esim.planName, dataTotalMb, esim.validityDays)}
          </p>
        </div>
        <DataRing leftMb={leftMb} totalMb={dataTotalMb} />
      </div>

      {expiresAt && (
        <p className={styles.activeMeta}>
          <span>
            <strong>
              {daysLeft} {daysLeft === 1 ? "day" : "days"}
            </strong>{" "}
            left
          </span>
          <span>Expires {formatDateTime(expiresAt)}</span>
        </p>
      )}

      <div className={styles.activeActions}>
        <Link href={`/account/esims/${esim.id}#top-up`} className="btn btn--sm">
          Top up data
        </Link>
        <Link href={`/account/esims/${esim.id}`} className={`btn btn--sm ${styles.ghost}`}>
          View details
        </Link>
      </div>
    </article>
  );
}

function DataRing({ leftMb, totalMb }: { leftMb: number | null; totalMb: number | null }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const share = leftMb === null || !totalMb ? 1 : leftMb / totalMb;

  return (
    <div className={styles.ring}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} className={styles.ringTrack} />
        <circle
          cx="50"
          cy="50"
          r={radius}
          className={styles.ringValue}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - share)}
        />
      </svg>
      <p className={styles.ringLabel}>
        <strong>{leftMb === null ? "∞" : formatGb(leftMb)}</strong>
        <span>GB left</span>
      </p>
    </div>
  );
}

function EsimHeader({ esim, badge }: { esim: EsimSummary; badge: React.ReactNode }) {
  return (
    <header className={styles.header}>
      <span className={styles.tile} data-tone={esim.tone} aria-hidden="true">
        {esim.code}
      </span>
      <div className={styles.headerText}>
        <h2 id={`${esim.id}-title`} className={styles.country}>
          {esim.countryName}
        </h2>
        <p className={styles.plan}>{describePlan(esim.planName, esim.dataTotalMb, esim.validityDays)}</p>
      </div>
      {badge}
    </header>
  );
}

function ReadyEsimCard({ esim }: { esim: EsimSummary }) {
  return (
    <article className={styles.card} aria-labelledby={`${esim.id}-title`}>
      <EsimHeader esim={esim} badge={<Badge tone="blue">Ready to install</Badge>} />
      <p className={styles.body}>
        Install it before your flight, while you’re on Wi‑Fi. It won’t start counting days until it
        connects in {esim.countryName}.
      </p>
      <Link href={`/account/esims/${esim.id}#install`} className={styles.outlineButton}>
        <QrCode />
        Install eSIM
      </Link>
    </article>
  );
}

function ProvisioningEsimCard({ esim }: { esim: EsimSummary }) {
  return (
    <article className={styles.card} aria-labelledby={`${esim.id}-title`} aria-busy="true">
      <EsimHeader esim={esim} badge={<Badge tone="yellow">Provisioning</Badge>} />
      <div className={styles.preparing} role="status">
        <span className={styles.spinner} aria-hidden="true" />
        <div className={styles.preparingText}>
          <strong>Preparing your eSIM…</strong>
          <span className={styles.progress} aria-hidden="true" />
        </div>
      </div>
      <p className={styles.body}>
        This usually takes under a minute. We’ll email you the moment it’s ready.
      </p>
    </article>
  );
}
