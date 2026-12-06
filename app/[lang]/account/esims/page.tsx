import type { Metadata } from "next";
import Image from "next/image";
import { Link } from "@/lib/i18n/navigation";
import { TripSearch } from "@/components/account/TripSearch";
import { DestinationFlag } from "@/components/plans/DestinationFlag";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { ArrowRight, Bolt, ChevronDown, Clock, Download } from "@/components/ui/icons";
import type { EsimSummary, OrderSummary } from "@/lib/account/types";
import type { EsimStatus } from "@/lib/generated/prisma/enums";
import { describePlan, formatDate, formatGb, formatMoney } from "@/lib/format";
import { ROUTES } from "@/lib/routes";
import { userService } from "@/server/container";
import { requireAccountUser } from "@/server/modules/auth/auth.guard";
import {
  getEsims,
  getPopularDestinations,
  getRecentOrders,
} from "@/server/modules/orders/account.queries";
import styles from "@/styles/pages/esims.module.css";

export const metadata: Metadata = { title: "My eSIMs" };

const CURRENT = new Set<EsimStatus>(["ACTIVE", "READY", "PROVISIONING"]);

/** Rows shown before "View all". */
const PREVIEW_ROWS = 3;

const STATUS: Record<EsimStatus, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: "Active", tone: "green" },
  READY: { label: "Ready to install", tone: "blue" },
  PROVISIONING: { label: "Preparing", tone: "yellow" },
  DEPLETED: { label: "Used up", tone: "neutral" },
  EXPIRED: { label: "Expired", tone: "neutral" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

export default async function EsimsPage({ searchParams }: PageProps<"/[lang]/account/esims">) {
  const user = await requireAccountUser("/account/esims");
  // Safety net: anything bought signed out with this email shows up here, whichever way the customer signed in.
  await userService.claimGuestOrders(user).catch(console.error);
  const [{ all }, esims, orders] = await Promise.all([
    searchParams,
    getEsims(user.id),
    getRecentOrders(user.id, PREVIEW_ROWS),
  ]);

  const current = esims.filter((esim) => CURRENT.has(esim.status));
  const past = esims.filter((esim) => !CURRENT.has(esim.status));
  const showAll = all === "1";
  const sorted = [...current, ...past];
  const visible = showAll ? sorted : sorted.slice(0, PREVIEW_ROWS);
  const hasMore = sorted.length > PREVIEW_ROWS;

  return (
    <main className={`container ${styles.page}`}>
      <section className={styles.hero} aria-labelledby="esims-title">
        <Image
          src="/images/accountBackground.png"
          alt=""
          fill
          priority
          quality={90}
          sizes="(max-width: 1240px) 100vw, 1240px"
          className={styles.heroImage}
        />
        <div className={styles.heroText}>
          <p className={styles.eyebrow}>Your Avealo account</p>
          <h1 id="esims-title" className={`display ${styles.title}`}>
            Where to <span className={styles.titleAccent}>next?</span>
          </h1>
          <p className={styles.lead}>
            Manage your eSIMs, track your usage and stay connected on your next trips.
          </p>
        </div>

        <ul className={styles.stats}>
          <Stat icon={<SimCard />} value={esims.length} label="Total eSIMs" />
          <Stat icon={<Bolt />} value={current.length} label="Active plans" />
          <Stat icon={<Clock />} value={past.length} label="Expired" />
        </ul>
      </section>

      <div className={styles.row}>
        <section className={`${styles.card} ${styles.esims}`} aria-labelledby="esim-list-title">
          <header className={styles.cardHeader}>
            <h2 id="esim-list-title" className={styles.cardTitle}>
              Your eSIMs
            </h2>
            {hasMore && (
              <Link
                href={showAll ? "/account/esims" : "/account/esims?all=1"}
                className={styles.viewAll}
                scroll={false}
              >
                {showAll ? "Show less" : "View all"}
                <ArrowRight />
              </Link>
            )}
          </header>

          {esims.length === 0 ? (
            <div className={styles.empty}>
              <p>No eSIMs yet. Pick a destination and your eSIM arrives in under a minute.</p>
              <Link href={ROUTES.destinations} className="btn btn--primary btn--sm">
                Buy an eSIM
              </Link>
            </div>
          ) : (
            <ul className={styles.list}>
              {visible.map((esim) => (
                <li key={esim.id}>
                  <EsimRow esim={esim} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className={styles.promo} aria-labelledby="promo-title">
          <Image
            src="/images/backg.png"
            alt=""
            fill
            sizes="(max-width: 1080px) 100vw, 520px"
            className={styles.promoImage}
          />
          <div className={styles.promoText}>
            <h2 id="promo-title" className={styles.promoTitle}>
              Stay connected anywhere you go.
            </h2>
            <p>Get a new eSIM in minutes and travel without limits.</p>
            <Link href={ROUTES.destinations} className={`btn btn--sm ${styles.promoButton}`}>
              Buy an eSIM
              <ArrowRight />
            </Link>
          </div>
          <div className={styles.phone} aria-hidden="true">
            <span className={styles.phoneScreen}>avealo</span>
          </div>
        </aside>
      </div>

      <div className={styles.rowEven}>
        <TripSearch destinations={getPopularDestinations()} stacked />
        <RecentOrderList orders={orders} />
      </div>
    </main>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <li className={styles.stat}>
      <span className={styles.statIcon} aria-hidden="true">
        {icon}
      </span>
      <span className={styles.statText}>
        <strong>{value}</strong>
        <span>{label}</span>
      </span>
    </li>
  );
}

function EsimRow({ esim }: { esim: EsimSummary }) {
  const status = STATUS[esim.status];
  const flag = esim.flagCode
    ? { kind: "country" as const, code: esim.flagCode }
    : { kind: "global" as const, code: esim.code };

  return (
    <Link href={`/account/esims/${esim.id}`} className={styles.esimRow} data-status={esim.status}>
      <DestinationFlag entry={flag} size={34} className={styles.flag} />
      <span className={styles.esimText}>
        <strong>{esim.countryName}</strong>
        <span>{describePlan(esim.planName, esim.dataTotalMb, esim.validityDays)}</span>
      </span>
      <Usage esim={esim} />
      <span className={styles.status}>
        <Badge tone={status.tone}>{status.label}</Badge>
      </span>
      <span className={styles.chevron} aria-hidden="true">
        <ChevronDown />
      </span>
    </Link>
  );
}

/** "650 MB" under a gigabyte, "1.5 GB" above. */
function formatData(mb: number) {
  return mb < 1024 ? `${Math.round(mb)} MB` : `${formatGb(mb)} GB`;
}

function Usage({ esim }: { esim: EsimSummary }) {
  if (esim.status === "PROVISIONING") {
    return <span className={`${styles.usage} ${styles.usageNote}`}>Preparing your eSIM…</span>;
  }
  if (esim.status === "READY") {
    return <span className={`${styles.usage} ${styles.usageNote}`}>Not installed yet</span>;
  }
  if (esim.dataTotalMb === null) {
    return (
      <span className={`${styles.usage} ${styles.unlimited}`}>
        <span className={styles.infinity} aria-hidden="true">
          ∞
        </span>
        Unlimited
      </span>
    );
  }

  const usedMb = esim.status === "DEPLETED" ? esim.dataTotalMb : Math.min(esim.dataUsedMb, esim.dataTotalMb);
  const percent = esim.dataTotalMb > 0 ? Math.round((usedMb / esim.dataTotalMb) * 100) : 0;

  return (
    <span className={styles.usage}>
      <span className={styles.usageLabel}>
        <span>
          <strong>{formatData(usedMb)}</strong> / {formatData(esim.dataTotalMb)}
        </span>
        <strong>{percent}%</strong>
      </span>
      <span
        className={styles.bar}
        role="progressbar"
        aria-label={`${esim.countryName} data used`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span style={{ width: `${percent}%` }} />
      </span>
    </span>
  );
}

function RecentOrderList({ orders }: { orders: OrderSummary[] }) {
  return (
    <section className={`${styles.card} ${styles.orders}`} aria-labelledby="recent-orders-title">
      <header className={styles.cardHeader}>
        <h2 id="recent-orders-title" className={styles.cardTitle}>
          Recent orders
        </h2>
      </header>

      {orders.length === 0 ? (
        <p className={styles.emptyText}>No orders yet — your first eSIM will show up here.</p>
      ) : (
        <ul className={styles.list}>
          {orders.map((order) => (
            <li key={order.id} className={styles.orderRow}>
              <span className={styles.orderIcon} aria-hidden="true">
                <ShoppingBag />
              </span>
              <span className={styles.orderNumber}>{order.orderNumber}</span>
              <span className={styles.orderItem}>{order.item}</span>
              <span className={styles.orderDate}>{formatDate(order.createdAt)}</span>
              <span className={styles.orderTotal}>{formatMoney(order.totalMinor, order.currency)}</span>
              {order.invoiceUrl ? (
                <a
                  href={order.invoiceUrl}
                  download
                  className={styles.orderInvoice}
                  aria-label={`Download invoice for order ${order.orderNumber}`}
                  title="Download invoice (PDF)"
                >
                  <Download />
                </a>
              ) : (
                <span className={styles.orderInvoice} aria-hidden="true" />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SimCard() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7 2.75h7.4L18.25 6.6V19A2.25 2.25 0 0 1 16 21.25H7A2.25 2.25 0 0 1 4.75 19V5A2.25 2.25 0 0 1 7 2.75Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M9 12.5h.01M12 12.5h.01M15 12.5h.01M9 16h.01M12 16h.01M15 16h.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function ShoppingBag() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path
        d="M3.75 6.25h10.5l-.7 8.1a1.25 1.25 0 0 1-1.25 1.15H5.7a1.25 1.25 0 0 1-1.25-1.15l-.7-8.1Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M6.5 8V5a2.5 2.5 0 0 1 5 0v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
