import { CopyButton } from "@/components/ui/CopyButton";
import { Download } from "@/components/ui/icons";
import type { EsimDetail } from "@/lib/account/types";
import { daysUntil, formatIccid } from "@/lib/format";
import { format } from "@/lib/i18n/format";
import { getMessages, getUnits } from "@/lib/i18n/server";
import styles from "@/styles/esim/esim-detail.module.css";

/** Big data ring, validity bar and the used / expires tiles. */
export async function UsageCard({ esim }: { esim: EsimDetail }) {
  const [{ esims, units }, u] = await Promise.all([getMessages(), getUnits()]);
  const t = esims.detail;
  const { dataTotalMb, dataUsedMb, validityDays, expiresAt, status } = esim;
  const leftMb = dataTotalMb === null ? null : Math.max(0, dataTotalMb - dataUsedMb);
  const share = leftMb === null || !dataTotalMb ? 1 : leftMb / dataTotalMb;
  const daysUsed =
    status === "ACTIVE" && expiresAt && validityDays !== null
      ? Math.min(validityDays, Math.max(0, validityDays - daysUntil(expiresAt)))
      : 0;
  // A top-up can run past the plan's own number of days; then only the end date is right.
  const countsDays = validityDays !== null && !(expiresAt && daysUntil(expiresAt) > validityDays);
  const started = status === "ACTIVE" || status === "DEPLETED" || status === "EXPIRED";

  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  return (
    <section className={`${styles.card} ${styles.usage}`} aria-label={t.usageLabel}>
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
          <strong>{leftMb === null ? "∞" : leftMb < 1024 ? Math.round(leftMb) : u.number(leftMb / 1024)}</strong>
          <span>
            {leftMb === null || dataTotalMb === null
              ? units.unlimitedData
              : format(t.left, { unit: format(leftMb < 1024 ? units.mb : units.gb, { count: "" }).replace(/\s/g, ""), total: u.megabytes(dataTotalMb) })}
          </span>
        </p>
      </div>

      <div className={styles.usageInfo}>
        <div className={styles.validityRow}>
          <strong>{t.validity}</strong>
          <span>
            {validityDays === null
              ? t.neverExpires
              : !started
                ? format(t.startsOnConnect, { validity: u.days(validityDays) })
                : status === "ACTIVE" && countsDays && expiresAt
                  ? format(t.daysUsed, { used: daysUsed, total: validityDays })
                  : status === "ACTIVE" && expiresAt
                    ? format(t.timeLeft, { validity: u.days(daysUntil(expiresAt)) })
                    : u.days(validityDays)}
          </span>
        </div>
        <div className={styles.validityBar} aria-hidden="true">
          <span style={{ width: `${validityDays && countsDays ? (daysUsed / validityDays) * 100 : 0}%` }} />
        </div>

        <dl className={styles.stats}>
          <div>
            <dt>{t.used}</dt>
            <dd>{u.megabytes(dataUsedMb)}</dd>
          </div>
          <div>
            <dt>{started && status !== "ACTIVE" ? t.ended : t.expires}</dt>
            {expiresAt ? (
              <dd>{u.shortDate(expiresAt)}</dd>
            ) : (
              <dd className={styles.statPending}>{validityDays === null ? t.never : started ? "—" : t.afterActivation}</dd>
            )}
          </div>
        </dl>

        {esim.usageUpdatedAt && (
          <p className={styles.updated}>{format(t.updated, { ago: u.ago(esim.usageUpdatedAt) })}</p>
        )}
      </div>
    </section>
  );
}

export async function DetailsCard({ esim }: { esim: EsimDetail }) {
  const [{ esims }, u] = await Promise.all([getMessages(), getUnits()]);
  const t = esims.detail;
  const purchase = esim.history.find((entry) => entry.kind === "PURCHASE");
  const topUps = esim.history.filter((entry) => entry.kind === "TOP_UP" && !entry.pending);
  const planLabel = [
    `${esim.planName} ${purchase ? u.megabytes(purchase.dataMb) : ""}`.trim(),
    ...topUps.map((topUp) => format(t.topUpItem, { data: u.megabytes(topUp.dataMb) })),
  ].join(" + ");

  return (
    <section className={styles.card} aria-labelledby="details-title">
      <h2 id="details-title" className={styles.cardTitle}>
        {t.details}
      </h2>
      <dl className={styles.details}>
        <div>
          <dt>ICCID</dt>
          <dd className={styles.iccid}>
            {esim.iccid ? (
              <>
                <span className={styles.mono} dir="ltr">{formatIccid(esim.iccid)}</span>
                <CopyButton value={esim.iccid} label="ICCID" />
              </>
            ) : (
              <span className={styles.muted}>{t.assigning}</span>
            )}
          </dd>
        </div>
        {esim.phoneNumber && (
          <div>
            <dt>{t.phoneNumber}</dt>
            <dd className={styles.mono}>{esim.phoneNumber}</dd>
          </div>
        )}
        <div>
          <dt>{t.plan}</dt>
          <dd>{planLabel}</dd>
        </div>
        <div>
          <dt>{t.order}</dt>
          <dd className={`${styles.mono} ${styles.order}`}>{esim.orderNumber}</dd>
        </div>
        <div>
          <dt>{t.purchased}</dt>
          <dd>{u.date(esim.purchasedAt)}</dd>
        </div>
      </dl>
    </section>
  );
}

export async function HistoryCard({ esim }: { esim: EsimDetail }) {
  const [{ esims }, u] = await Promise.all([getMessages(), getUnits()]);
  const t = esims.detail;
  return (
    <section className={styles.card} aria-labelledby="history-title">
      <h2 id="history-title" className={styles.cardTitle}>
        {t.history}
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
                  ? [format(t.historyTopUp, { data: u.megabytes(entry.dataMb) }), ...(entry.pending ? [t.beingAdded] : [])].join(" · ")
                  : format(t.historyPurchase, { data: u.megabytes(entry.dataMb) })}
              </strong>
              <span>
                {u.date(entry.createdAt)} · {entry.orderNumber}
              </span>
            </span>
            <span className={styles.historyAmount}>{u.money(entry.amountMinor, entry.currency)}</span>
            {entry.invoiceUrl && (
              <a
                href={entry.invoiceUrl}
                download
                className={styles.historyInvoice}
                aria-label={format(esims.invoiceFor, { order: entry.orderNumber })}
                title={esims.invoice}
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
export async function PreparingCard() {
  const { esims, install } = await getMessages();
  return (
    <section className={styles.card} aria-labelledby="preparing-title" aria-busy="true">
      <h2 id="preparing-title" className={styles.cardTitle}>
        {install.title}
      </h2>
      <div className={styles.preparing} role="status">
        <span className={styles.spinner} aria-hidden="true" />
        <strong>{esims.preparing}</strong>
      </div>
      <p className={styles.muted}>
        {esims.detail.preparingBody}
      </p>
    </section>
  );
}
