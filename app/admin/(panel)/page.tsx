import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton, AutoSubmitSelect } from "@/components/admin/actions";
import { CreateOrderButton } from "@/components/admin/forms";
import { GlobalSearch } from "@/components/admin/GlobalSearch";
import { BellIcon } from "@/components/admin/icons";
import { RevenueChart } from "@/components/admin/RevenueChart";
import { StatusPill } from "@/components/admin/ui";
import { formatMoneyWhole, SOURCE_LABELS } from "@/lib/admin/labels";
import { ADMIN_PATHS } from "@/lib/admin/url";
import { formatMoney } from "@/lib/format";
import { adminDashboardService, adminOrdersService } from "@/server/container";
import { overviewQuery, readSearchParams } from "@/server/modules/admin/admin.schema";
import type { AttentionItem, Kpi } from "@/server/modules/admin/dashboard.service";
import { requireAdminPage } from "@/server/modules/auth/auth.guard";
import styles from "@/styles/admin/overview.module.css";
import ui from "@/styles/admin/ui.module.css";

export const metadata: Metadata = { title: "Overview" };

const SOURCE_COLORS: Record<string, string> = {
  WEB: "var(--brand)",
  IOS: "var(--ink)",
  ANDROID: "var(--teal)",
  ADMIN: "#9da2c2",
};

function Delta({ kpi, upIsBad = false }: { kpi: Kpi; upIsBad?: boolean }) {
  if (kpi.previous === 0) {
    return kpi.value > 0 ? <span className={styles.delta} data-flat="">New</span> : null;
  }
  const change = ((kpi.value - kpi.previous) / Math.abs(kpi.previous)) * 100;
  const rounded = Math.round(change * 10) / 10;
  const bad = upIsBad ? rounded > 0 : rounded < 0;
  return (
    <span className={styles.delta} data-bad={bad || undefined} data-flat={rounded === 0 || undefined}>
      {rounded > 0 ? "+" : ""}
      {rounded.toFixed(1)}%
    </span>
  );
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

function AttentionAction({ item }: { item: AttentionItem }) {
  switch (item.kind) {
    case "order-failed":
      return (
        <ActionButton endpoint={`/admin/orders/${item.orderId}/retry`} size="small" success="Queued for fulfilment">
          Retry
        </ActionButton>
      );
    case "webhook-failed":
      return (
        <ActionButton endpoint={`/admin/webhooks/${item.webhookId}/replay`} size="small" success="Queued for reprocessing">
          Replay
        </ActionButton>
      );
    default:
      return (
        <Link className={`${ui.btn} ${ui.small}`} href={`${ADMIN_PATHS.orders}?id=${item.orderId}`}>
          {item.kind === "payment-action" ? "View" : "Resolve"}
        </Link>
      );
  }
}

export default async function AdminOverviewPage({ searchParams }: PageProps<"/admin">) {
  const admin = await requireAdminPage();
  const query = readSearchParams(overviewQuery, await searchParams);
  const [data, plans] = await Promise.all([
    adminDashboardService.getOverview(query),
    adminOrdersService.planOptions(),
  ]);
  const { currency } = data;
  const firstName = admin.name?.trim().split(/\s+/)[0] ?? "ops";
  const maxDestination = Math.max(1, ...data.destinations.rows.map((row) => row.orders));

  return (
    <>
      <div className={styles.topbar}>
        <GlobalSearch />
        <form className={styles.filters} method="get">
          <AutoSubmitSelect name="range" defaultValue={String(data.range)} aria-label="Period">
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </AutoSubmitSelect>
          <AutoSubmitSelect name="currency" defaultValue={currency} aria-label="Currency">
            {["EUR", "USD", "GBP", "CHF"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </AutoSubmitSelect>
          <noscript>
            <button className={ui.btn}>Apply</button>
          </noscript>
        </form>
        <Link
          href={`${ADMIN_PATHS.orders}?status=ATTENTION`}
          className={styles.bell}
          data-alert={data.attention.total > 0 || undefined}
          aria-label={`${data.attention.total} items need attention`}
        >
          <BellIcon />
        </Link>
        <CreateOrderButton plans={plans} />
      </div>

      <div className={styles.greeting}>
        <h1>
          {greeting()}, <span>{firstName}.</span>
        </h1>
        <p>
          Orders paid in {currency} · last {data.range} days · as of{" "}
          {new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC
        </p>
      </div>

      <section className={styles.kpis} aria-label="Key figures">
        <div className={styles.kpi}>
          <div className={styles.kpiHead}>
            Revenue <Delta kpi={data.revenue} />
          </div>
          <p className={styles.kpiValue}>{formatMoneyWhole(data.revenue.value, currency)}</p>
          <p className={styles.kpiNote}>vs. {formatMoneyWhole(data.previousRevenueMinor, currency)} previous {data.range} days</p>
        </div>
        <div className={styles.kpi}>
          <div className={styles.kpiHead}>
            Paid orders <Delta kpi={data.paidOrders} />
          </div>
          <p className={styles.kpiValue}>{data.paidOrders.value.toLocaleString("en-GB")}</p>
          <p className={styles.kpiNote}>Avg. order {formatMoney(data.averageOrderMinor, currency)}</p>
        </div>
        <div className={styles.kpi}>
          <div className={styles.kpiHead}>
            Active eSIMs <Delta kpi={data.esims.issued} />
          </div>
          <p className={styles.kpiValue}>{data.esims.active.toLocaleString("en-GB")}</p>
          <p className={styles.kpiNote}>
            {data.esims.ready.toLocaleString("en-GB")} ready to install · change is new eSIMs issued
          </p>
        </div>
        <div className={styles.kpi}>
          <div className={styles.kpiHead}>
            Refunds <Delta kpi={data.refunds} upIsBad />
          </div>
          <p className={styles.kpiValue}>{formatMoneyWhole(data.refunds.value, currency)}</p>
          <p className={styles.kpiNote}>
            {data.refundCount} refund{data.refundCount === 1 ? "" : "s"} · {(data.refundRate * 100).toFixed(1)}% of orders
          </p>
        </div>
      </section>

      <div className={styles.row}>
        <section className={ui.card}>
          <div className={styles.cardHead}>
            <div>
              <h2 className={ui.cardTitle}>Revenue</h2>
              <p className={ui.cardSub}>Paid orders, net of refunds</p>
            </div>
            <div className={styles.legend}>
              <span>This period</span>
              <span>Previous</span>
            </div>
          </div>
          <RevenueChart points={data.series} currency={currency} />
        </section>

        <section className={ui.card}>
          <h2 className={ui.cardTitle} style={{ marginBottom: 16 }}>
            Orders by source
          </h2>
          <div className={styles.sources}>
            {data.bySource.map((row) => (
              <div key={row.source} className={styles.source}>
                <p>
                  {SOURCE_LABELS[row.source]}
                  <span>
                    {row.count.toLocaleString("en-GB")} · {Math.round(row.share * 100)}%
                  </span>
                </p>
                <div className={ui.bar}>
                  <span style={{ width: `${row.share * 100}%`, ["--bar" as string]: SOURCE_COLORS[row.source] }} />
                </div>
              </div>
            ))}
          </div>
          <div className={styles.success}>
            Fulfilment success
            <strong>{data.fulfilment === null ? "—" : `${(data.fulfilment * 100).toFixed(1)}%`}</strong>
          </div>
        </section>
      </div>

      <div className={styles.rowEven}>
        <section className={ui.cardFlush} id="attention">
          <div className={`${styles.cardHead} ${styles.headPad}`}>
            <h2 className={ui.cardTitle}>
              Needs attention
              {data.attention.total > 0 && <span className={styles.badge}>{data.attention.total}</span>}
            </h2>
            <Link href={`${ADMIN_PATHS.orders}?status=ATTENTION`} className={styles.viewAll}>
              View all
            </Link>
          </div>
          {data.attention.items.length === 0 ? (
            <p className={ui.empty}>All clear — nothing needs attention.</p>
          ) : (
            <ul className={styles.attention}>
              {data.attention.items.map((item) => (
                <li key={`${item.kind}-${item.id}`}>
                  <StatusPill status={item.status} />
                  <div style={{ minWidth: 0 }}>
                    <strong>{item.title}</strong>
                    <small>{item.meta}</small>
                  </div>
                  <AttentionAction item={item} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={ui.cardFlush}>
          <div className={`${styles.cardHead} ${styles.headPad}`}>
            <h2 className={ui.cardTitle}>Top destinations</h2>
          </div>
          {data.destinations.rows.length === 0 ? (
            <p className={ui.empty}>No country-plan sales in this period yet.</p>
          ) : (
            <div className={ui.tableWrap}>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Country</th>
                    <th>Orders</th>
                    <th style={{ width: "34%" }}>Share</th>
                    <th className={ui.right}>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.destinations.rows.map((row) => (
                    <tr key={row.isoCode}>
                      <td className={ui.nowrap}>
                        <span className={styles.iso}>{row.isoCode}</span>
                        <strong>{row.name}</strong>
                      </td>
                      <td>{row.orders.toLocaleString("en-GB")}</td>
                      <td>
                        <div className={ui.bar} title={`${Math.round((row.orders / data.destinations.total) * 100)}% of country-plan orders`}>
                          <span style={{ width: `${(row.orders / maxDestination) * 100}%` }} />
                        </div>
                      </td>
                      <td className={`${ui.right} ${ui.strong}`}>{formatMoneyWhole(row.revenueMinor, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
