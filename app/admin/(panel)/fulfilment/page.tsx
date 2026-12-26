import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/actions";
import { PromptButton } from "@/components/admin/forms";
import { Empty, PageHeader, Pager, SearchForm, StatusPill } from "@/components/admin/ui";
import { humanize, planLabel, shortId } from "@/lib/admin/labels";
import { ADMIN_PATHS, hrefWith, type QueryState } from "@/lib/admin/url";
import { formatDateTime, formatIccid, formatMoney, formatRelative } from "@/lib/format";
import { adminFulfilmentService } from "@/server/container";
import { fulfilmentsQuery, readSearchParams } from "@/server/modules/admin/admin.schema";
import { requireAdminPage } from "@/server/modules/auth/auth.guard";
import ui from "@/styles/admin/ui.module.css";

export const metadata: Metadata = { title: "Fulfilment" };

const STATUSES = ["PENDING", "SUBMITTING", "PROCESSING", "AWAITING_BALANCE", "UNKNOWN", "NEEDS_REVIEW", "FULFILLED", "FAILED", "REFUNDED"] as const;

/** What each open state means for the person looking at it. */
const MEANING: Partial<Record<string, string>> = {
  PENDING: "Waiting for its turn. The worker buys it by itself.",
  SUBMITTING: "Being bought right now.",
  PROCESSING: "Keepgo accepted the order and is still preparing the eSIM.",
  AWAITING_BALANCE: "Our Keepgo balance is too low. It goes on by itself after a top-up.",
  UNKNOWN: "Keepgo’s answer never arrived. The worker is checking whether the eSIM was issued before doing anything else.",
  NEEDS_REVIEW: "It couldn’t be settled automatically. Check the line at Keepgo, then choose below.",
};

export default async function AdminFulfilmentPage({ searchParams }: PageProps<"/admin/fulfilment">) {
  await requireAdminPage();
  const query = readSearchParams(fulfilmentsQuery, await searchParams);
  const [list, detail, health] = await Promise.all([
    adminFulfilmentService.list(query),
    query.id ? adminFulfilmentService.get(query.id) : null,
    adminFulfilmentService.health(),
  ]);
  const current: QueryState = { q: query.q, status: query.status, page: query.page > 1 ? query.page : undefined, id: query.id };
  const path = ADMIN_PATHS.fulfilment;
  const report = health.reconciliation;
  const differences = report ? [...report.unqueued, ...report.stuck, ...report.unclaimedLines, ...report.unexplainedCharges] : [];

  return (
    <>
      <PageHeader title="Fulfilment" />

      <div className={ui.tiles}>
        <div className={ui.tile} data-tone={health.balanceLow ? "red" : undefined}>
          Keepgo balance
          <strong>{health.balanceMinor === null ? "—" : formatMoney(health.balanceMinor, "USD")}</strong>
          <span className={ui.subtle}>
            {health.waitingCostMinor > 0
              ? `${formatMoney(health.waitingCostMinor, "USD")} needed for waiting orders`
              : health.balanceAt
                ? `Checked ${formatRelative(health.balanceAt)}`
                : "Not checked yet"}
          </span>
        </div>
        <div className={ui.tile} data-tone={health.purchasesEnabled ? undefined : "red"}>
          Buying
          <strong>{health.purchasesEnabled ? "On" : "Off"}</strong>
          <span className={ui.subtle}>
            {health.purchasesEnabled ? "Paid orders are bought automatically" : health.configured ? "KEEPGO_PURCHASES_ENABLED isn’t true" : "No Keepgo credentials"}
          </span>
        </div>
        <div className={ui.tile} data-tone={health.workerAlive ? "green" : "red"}>
          Worker
          <strong>{health.workerAlive ? "Running" : "Not running"}</strong>
          <span className={ui.subtle}>{health.heartbeat ? `Last seen ${formatRelative(health.heartbeat)}` : "Never seen"}</span>
        </div>
        <div className={ui.tile} data-tone={differences.length ? "red" : undefined}>
          Daily check
          <strong>{report ? (differences.length ? `${differences.length} to look at` : "All matches") : "—"}</strong>
          <span className={ui.subtle}>{report ? formatDateTime(new Date(report.at)) : "Not run yet"}</span>
        </div>
      </div>
      {report && differences.length > 0 && (
        <div className={ui.note} style={{ marginBottom: 16 }}>
          {report.unqueued.length > 0 && <p>Paid but never queued: {report.unqueued.join(", ")}</p>}
          {report.stuck.length > 0 && <p>Open for more than a day: {report.stuck.join(", ")}</p>}
          {report.unclaimedLines.length > 0 && <p>eSIMs at Keepgo without an order: {report.unclaimedLines.join(", ")}</p>}
          {report.unexplainedCharges.length > 0 && <p>Keepgo charges without an order: {report.unexplainedCharges.join(", ")}</p>}
        </div>
      )}

      <SearchForm current={current} placeholder="Order #, email, ICCID, Keepgo request or transaction id" />

      <nav className={ui.chips} aria-label="Filter by status">
        <Link href={hrefWith(path, current, { status: null, id: null })} className={ui.chip} aria-current={!query.status ? "page" : undefined}>
          All <span>{list.counts.ALL}</span>
        </Link>
        <Link
          href={hrefWith(path, current, { status: "ATTENTION", id: null })}
          className={ui.chip}
          aria-current={query.status === "ATTENTION" ? "page" : undefined}
        >
          Needs attention <span>{list.counts.ATTENTION}</span>
        </Link>
        {STATUSES.filter((status) => list.counts[status] || query.status === status).map((status) => (
          <Link
            key={status}
            href={hrefWith(path, current, { status, id: null })}
            className={ui.chip}
            aria-current={query.status === status ? "page" : undefined}
          >
            {humanize(status)} <span>{list.counts[status] ?? 0}</span>
          </Link>
        ))}
      </nav>

      <div className={detail ? ui.split : undefined}>
        <section className={ui.cardFlush}>
          {list.rows.length === 0 ? (
            <Empty>No purchases match these filters.</Empty>
          ) : (
            <div className={ui.tableWrap}>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Item</th>
                    <th>Status</th>
                    <th>Last message</th>
                    <th className={ui.right}>Cost</th>
                    <th>Queued</th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((row) => (
                    <tr key={row.id} data-selected={row.id === query.id || undefined}>
                      <td className={ui.nowrap}>
                        <Link className={ui.rowLink} href={hrefWith(path, current, { id: row.id })} scroll={false}>
                          {row.orderItem.order.orderNumber}
                        </Link>
                        <span className={ui.subtle}>{row.orderItem.order.email}</span>
                      </td>
                      <td>
                        {row.kind === "TOP_UP" ? "Top-up · " : ""}
                        {planLabel(row.orderItem.plan)}
                      </td>
                      <td>
                        <StatusPill status={row.status} />
                      </td>
                      <td className={ui.muted}>{row.lastError ?? "—"}</td>
                      <td className={`${ui.right} ${ui.nowrap}`}>{formatMoney(row.expectedCostMinor, "USD")}</td>
                      <td className={`${ui.muted} ${ui.nowrap}`}>{formatDateTime(row.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager path={path} current={current} page={list.page} pageSize={list.pageSize} total={list.total} />
        </section>

        {detail && <Panel row={detail} />}
      </div>
      {query.id && !detail && <p className={ui.note} style={{ marginTop: 16 }}>That purchase no longer exists.</p>}
    </>
  );
}

function Panel({ row }: { row: NonNullable<Awaited<ReturnType<typeof adminFulfilmentService.get>>> }) {
  const { order } = row.orderItem;
  const endpoint = `/admin/fulfilments/${row.id}`;
  const cost = formatMoney(row.expectedCostMinor, "USD");
  const facts: [string, string | null][] = [
    ["Kind", row.kind === "TOP_UP" ? "Top-up" : "New eSIM"],
    ["Attempts", String(row.attempts)],
    ["First sent", row.firstSentAt && formatDateTime(row.firstSentAt)],
    ["Last sent", row.lastSentAt && formatDateTime(row.lastSentAt)],
    ["Delivered", row.fulfilledAt && formatDateTime(row.fulfilledAt)],
    ["Email", row.emailSentAt ? `Sent ${formatDateTime(row.emailSentAt)}` : row.emailAttempts ? `${row.emailAttempts} failed attempts` : null],
    ["ICCID", row.iccid && formatIccid(row.iccid)],
    ["Error code", row.lastErrorCode],
  ];
  const ids: [string, string | null][] = [
    ["Keepgo order id", row.keepgoRequestId],
    ["X-Request-Id", row.lastRequestId],
    ["Transaction", row.transactionId],
    ["Idempotency key", row.idempotencyKey],
  ];

  return (
    <aside className={ui.panel} aria-label={`Purchase for ${order.orderNumber}`}>
      <div className={ui.panelHead}>
        <div>
          <p className={ui.panelTitle}>
            <Link href={`${ADMIN_PATHS.orders}?id=${order.id}`}>{order.orderNumber}</Link>
          </p>
          <p className={ui.subtle}>
            {planLabel(row.orderItem.plan)} · order {humanize(order.status).toLowerCase()}
          </p>
        </div>
        <StatusPill status={row.status} />
      </div>

      {MEANING[row.status] && <p className={ui.note}>{MEANING[row.status]}</p>}
      {row.lastError && <p className={ui.hint}>{row.lastError}</p>}

      <dl className={ui.kv}>
        {facts.map(([label, value]) =>
          value ? (
            <div key={label} style={{ display: "contents" }}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ) : null,
        )}
        {ids.map(([label, value]) =>
          value ? (
            <div key={label} style={{ display: "contents" }}>
              <dt>{label}</dt>
              <dd className={ui.mono} title={value}>
                {shortId(value, 14, 6)}
              </dd>
            </div>
          ) : null,
        )}
      </dl>

      {Object.values(row.can).some(Boolean) && (
        <div className={ui.buttonGrid}>
          {row.can.recheck && (
            <ActionButton endpoint={endpoint} body={{ action: "recheck" }} variant="primary" success="The worker is checking with Keepgo">
              Check at Keepgo
            </ActionButton>
          )}
          {row.can.retry && (
            <ActionButton endpoint={endpoint} body={{ action: "retry" }} success="Queued again with the same key">
              Retry safely
            </ActionButton>
          )}
          {row.can.attach && (
            <PromptButton
              endpoint={endpoint}
              body={{ action: "attach" }}
              field="iccid"
              label="Attach eSIM…"
              title="Attach an eSIM Keepgo already issued"
              text="Use this when the eSIM is in your Keepgo account but not on the order. Nothing is bought; the customer gets the email."
              inputLabel="ICCID"
              success="eSIM attached"
            />
          )}
          {row.can.fail && (
            <ActionButton
              endpoint={endpoint}
              body={{ action: "fail" }}
              variant="danger"
              success="Marked as failed"
              confirm={{
                title: "Give up on this purchase?",
                text: "It won’t be bought. The customer isn’t refunded automatically: do that from the order next.",
                action: "Mark as failed",
              }}
            >
              Mark as failed
            </ActionButton>
          )}
          {row.can.orderAgain && (
            <ActionButton
              endpoint={endpoint}
              body={{ action: "order-again", confirm: true }}
              variant="danger"
              success="Queued as a new purchase"
              confirm={{
                title: "Buy it again?",
                text: `This is a completely new purchase and takes ${cost} from the Keepgo balance.${
                  row.uncertain || row.keepgoRequestId
                    ? " Keepgo may already have charged for the first one. Look for it in your Keepgo account before you continue."
                    : ""
                }`,
                action: `Buy again for ${cost}`,
              }}
            >
              Order again…
            </ActionButton>
          )}
        </div>
      )}

      {row.log.length > 0 && (
        <div>
          <p className={ui.label}>Admin actions</p>
          <ol className={ui.timeline}>
            {row.log.map((entry) => (
              <li key={entry.id} data-tone="info">
                {humanize(entry.action.replace("fulfilment.", "").replaceAll("-", "_"))}
                <span className={ui.subtle}>
                  {entry.adminEmail} · {formatDateTime(entry.createdAt)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </aside>
  );
}
