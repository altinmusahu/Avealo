import { CopyButton } from "@/components/ui/CopyButton";
import { Download } from "@/components/ui/icons";
import type { EsimDetail } from "@/lib/account/types";
import {
  daysUntil,
  formatDate,
  formatGb,
  formatIccid,
  formatMoney,
  formatRelative,
} from "@/lib/format";
import styles from "@/styles/esim/esim-detail.module.css";

/** Big data ring, validity bar and the used / expires tiles. */
export function UsageCard({ esim }: { esim: EsimDetail }) {
  const { dataTotalMb, dataUsedMb, validityDays, expiresAt, status } = esim;
  const leftMb = dataTotalMb === null ? null : Math.max(0, dataTotalMb - dataUsedMb);
  const share = leftMb === null || !dataTotalMb ? 1 : leftMb / dataTotalMb;
  const daysUsed =
    status === "ACTIVE" && expiresAt ? Math.min(validityDays, validityDays - daysUntil(expiresAt)) : 0;
  const started = status === "ACTIVE" || status === "DEPLETED" || status === "EXPIRED";

  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  return (
    <section className={`${styles.card} ${styles.usage}`} aria-label="Data and validity">
      <div className={styles.bigRing}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={radius} className={styles.bigRingTrack} />
          <circle
            cx="50"
            cy="50"
            r={radius}
            className={styles.bigRingValue}
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - share)}
          />
        </svg>
        <p className={styles.bigRingLabel}>
          <strong>{leftMb === null ? "∞" : formatGb(leftMb)}</strong>
          <span>{dataTotalMb === null ? "Unlimited data" : `GB left of ${formatGb(dataTotalMb)} GB`}</span>
        </p>
      </div>

      <div className={styles.usageInfo}>
        <div className={styles.validityRow}>
          <strong>Validity</strong>
          <span>
            {started
              ? `${daysUsed} of ${validityDays} days used`
              : `${validityDays} days · starts when it connects`}
          </span>
        </div>
        <div className={styles.validityBar} aria-hidden="true">
          <span style={{ width: `${(daysUsed / validityDays) * 100}%` }} />
        </div>

        <dl className={styles.stats}>
          <div>
            <dt>Used</dt>
            <dd>{formatGb(dataUsedMb)} GB</dd>
          </div>
          <div>
            <dt>{status === "ACTIVE" ? "Expires" : started ? "Ended" : "Expires"}</dt>
            {expiresAt ? (
              <dd>{shortDate(expiresAt)}</dd>
            ) : (
              <dd className={styles.statPending}>After activation</dd>
            )}
          </div>
        </dl>

        {esim.usageUpdatedAt && (
          <p className={styles.updated}>Usage updated {formatRelative(esim.usageUpdatedAt)}</p>
        )}
      </div>
    </section>
  );
}

/** "7 Nov" — the stat tile has room for day and month only. */
function shortDate(date: Date) {
  return formatDate(date).replace(/ \d{4}$/, "");
}

export function DetailsCard({ esim }: { esim: EsimDetail }) {
  const purchase = esim.history.find((entry) => entry.kind === "PURCHASE");
  const topUps = esim.history.filter((entry) => entry.kind === "TOP_UP");
  const planLabel = [
    `${esim.planName} ${purchase ? `${formatGb(purchase.dataMb)} GB` : ""}`.trim(),
    ...topUps.map((topUp) => `${formatGb(topUp.dataMb)} GB top-up`),
  ].join(" + ");

  return (
    <section className={styles.card} aria-labelledby="details-title">
      <h2 id="details-title" className={styles.cardTitle}>
        Details
      </h2>
      <dl className={styles.details}>
        <div>
          <dt>ICCID</dt>
          <dd className={styles.iccid}>
            {esim.iccid ? (
              <>
                <span className={styles.mono}>{formatIccid(esim.iccid)}</span>
                <CopyButton value={esim.iccid} label="ICCID" />
              </>
            ) : (
              <span className={styles.muted}>Assigning…</span>
            )}
          </dd>
        </div>
        <div>
          <dt>Plan</dt>
          <dd>{planLabel}</dd>
        </div>
        <div>
          <dt>Network partner</dt>
          <dd>{esim.providerName}</dd>
        </div>
        <div>
          <dt>Order</dt>
          <dd className={`${styles.mono} ${styles.order}`}>{esim.orderNumber}</dd>
        </div>
        <div>
          <dt>Purchased</dt>
          <dd>{formatDate(esim.purchasedAt)}</dd>
        </div>
        <div>
          <dt>Installed on</dt>
          <dd>{esim.installedOn ?? <span className={styles.muted}>Not installed yet</span>}</dd>
        </div>
      </dl>
    </section>
  );
}

export function HistoryCard({ esim }: { esim: EsimDetail }) {
  return (
    <section className={styles.card} aria-labelledby="history-title">
      <h2 id="history-title" className={styles.cardTitle}>
        Top-up history
      </h2>
      <ul className={styles.history}>
        {esim.history.map((entry) => (
          <li key={entry.id} className={styles.historyRow}>
            <span className={styles.historyIcon} data-kind={entry.kind} aria-hidden="true">
              {entry.kind === "TOP_UP" ? "+" : <DocumentIcon />}
            </span>
            <span className={styles.historyText}>
              <strong>
                {entry.kind === "TOP_UP"
                  ? `+${formatGb(entry.dataMb)} GB top-up`
                  : `eSIM purchased · ${formatGb(entry.dataMb)} GB`}
              </strong>
              <span>
                {formatDate(entry.createdAt)} · {entry.orderNumber}
              </span>
            </span>
            <span className={styles.historyAmount}>{formatMoney(entry.amountMinor, entry.currency)}</span>
            {entry.invoiceUrl && (
              <a
                href={entry.invoiceUrl}
                download
                className={styles.historyInvoice}
                aria-label={`Download invoice for order ${entry.orderNumber}`}
                title="Download invoice (PDF)"
              >
                <Download />
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function DocumentIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
      <path
        d="M4 1.75h5.25L12.5 5v8.25c0 .55-.45 1-1 1H4c-.55 0-1-.45-1-1V2.75c0-.55.45-1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M9 1.75V5.25h3.5" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

/** Right column while the provider is still preparing the eSIM. */
export function PreparingCard() {
  return (
    <section className={styles.card} aria-labelledby="preparing-title" aria-busy="true">
      <h2 id="preparing-title" className={styles.cardTitle}>
        Install
      </h2>
      <div className={styles.preparing} role="status">
        <span className={styles.spinner} aria-hidden="true" />
        <strong>Preparing your eSIM…</strong>
      </div>
      <p className={styles.muted}>
        This usually takes under a minute. We’ll email you the QR code the moment it’s ready.
      </p>
    </section>
  );
}
