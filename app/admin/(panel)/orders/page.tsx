import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton, AutoSubmitSelect } from "@/components/admin/actions";
import { CreateOrderButton, RefundButton } from "@/components/admin/forms";
import { DownloadIcon } from "@/components/admin/icons";
import { Empty, PageHeader, Pager, SearchForm, StatusPill } from "@/components/admin/ui";
import { humanize, planLabel, shortId } from "@/lib/admin/labels";
import { ADMIN_PATHS, hrefWith, type QueryState } from "@/lib/admin/url";
import { formatDateTime, formatIccid, formatMoney } from "@/lib/format";
import { adminOrdersService } from "@/server/container";
import { ordersQuery, readSearchParams } from "@/server/modules/admin/admin.schema";
import type { OrderDetail } from "@/server/modules/admin/orders.service";
import { requireAdminPage } from "@/server/modules/auth/auth.guard";
import ui from "@/styles/admin/ui.module.css";

export const metadata: Metadata = { title: "Orders" };

const STATUS_TABS = [
  ["PENDING", "Pending"],
  ["PAID", "Paid"],
  ["FULFILLED", "Fulfilled"],
  ["PARTIALLY_FULFILLED", "Partially fulfilled"],
  ["FAILED", "Failed"],
  ["CANCELLED", "Cancelled"],
  ["REFUNDED", "Refunded"],
  ["PARTIALLY_REFUNDED", "Partially refunded"],
] as const;
/** Always shown; the rest only when they have orders. */
const CORE_TABS = new Set(["PENDING", "PAID", "FULFILLED", "FAILED", "REFUNDED"]);

export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdminPage();
  const query = readSearchParams(ordersQuery, await searchParams);
  const [list, detail, plans] = await Promise.all([
    adminOrdersService.list(query),
    query.id ? adminOrdersService.get(query.id) : null,
    adminOrdersService.planOptions(),
  ]);

  const current: QueryState = { q: query.q, status: query.status, source: query.source, currency: query.currency, page: query.page > 1 ? query.page : undefined, id: query.id };
  const path = ADMIN_PATHS.orders;
  const exportHref = hrefWith("/api/admin/orders/export/", { ...current, page: null, id: null });

  return (
    <>
      <PageHeader title="Orders">
        <a className={ui.btn} href={exportHref} download>
          <DownloadIcon />
          Export CSV
        </a>
        <CreateOrderButton plans={plans} />
      </PageHeader>

      <SearchForm current={current} placeholder="Order #, email, payment intent…">
        <AutoSubmitSelect name="source" defaultValue={query.source ?? ""} aria-label="Source">
          <option value="">All sources</option>
          <option value="WEB">Web</option>
          <option value="IOS">iOS app</option>
          <option value="ANDROID">Android app</option>
          <option value="ADMIN">Admin</option>
        </AutoSubmitSelect>
        <AutoSubmitSelect name="currency" defaultValue={query.currency ?? ""} aria-label="Currency">
          <option value="">All currencies</option>
          {["EUR", "USD", "GBP", "CHF"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </AutoSubmitSelect>
      </SearchForm>

      <nav className={ui.chips} aria-label="Filter by status">
        <Link href={hrefWith(path, current, { status: null, id: null })} className={ui.chip} aria-current={!query.status ? "page" : undefined}>
          All <span>{list.counts.ALL ?? 0}</span>
        </Link>
        {STATUS_TABS.filter(([status]) => CORE_TABS.has(status) || list.counts[status] || query.status === status).map(
          ([status, label]) => (
            <Link
              key={status}
              href={hrefWith(path, current, { status, id: null })}
              className={ui.chip}
              aria-current={query.status === status ? "page" : undefined}
            >
              {label} <span>{list.counts[status] ?? 0}</span>
            </Link>
          ),
        )}
        {(list.counts.ATTENTION > 0 || query.status === "ATTENTION") && (
          <Link
            href={hrefWith(path, current, { status: "ATTENTION", id: null })}
            className={ui.chip}
            aria-current={query.status === "ATTENTION" ? "page" : undefined}
          >
            Needs attention <span>{list.counts.ATTENTION}</span>
          </Link>
        )}
      </nav>

      <div className={detail ? ui.split : undefined}>
        <section className={ui.cardFlush}>
          {list.rows.length === 0 ? (
            <Empty>No orders match these filters.</Empty>
          ) : (
            <div className={ui.tableWrap}>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Items</th>
                    <th>Source</th>
                    <th>Status</th>
                    <th className={ui.right}>Total</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((order) => (
                    <tr key={order.id} data-selected={order.id === query.id || undefined}>
                      <td className={ui.nowrap}>
                        <Link className={ui.rowLink} href={hrefWith(path, current, { id: order.id })} scroll={false}>
                          {order.orderNumber}
                        </Link>
                      </td>
                      <td>{order.email}</td>
                      <td className={ui.muted}>{order.itemsLabel}</td>
                      <td>
                        <span className={ui.tag}>{order.source}</span>
                      </td>
                      <td>
                        <StatusPill status={order.status} />
                      </td>
                      <td className={`${ui.right} ${ui.strong} ${ui.nowrap}`}>{formatMoney(order.totalMinor, order.currency)}</td>
                      <td className={`${ui.muted} ${ui.nowrap}`}>{formatDateTime(order.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager path={path} current={current} page={list.page} pageSize={list.pageSize} total={list.total} />
        </section>

        {detail && <OrderPanel order={detail} />}
      </div>
      {query.id && !detail && <p className={ui.note} style={{ marginTop: 16 }}>That order no longer exists.</p>}
    </>
  );
}

function OrderPanel({ order }: { order: NonNullable<OrderDetail> }) {
  const actions = order.can;
  const none = !actions.retry && !actions.resendEmail && !actions.refund && !actions.cancel;

  return (
    <aside className={ui.panel} aria-label={`Order ${order.orderNumber}`}>
      <div className={ui.panelHead}>
        <div>
          <p className={ui.panelTitle}>{order.orderNumber}</p>
          <p className={ui.subtle}>
            {order.user ? (
              <Link href={`${ADMIN_PATHS.customers}?id=${order.user.id}`} style={{ color: "var(--brand)" }}>
                {order.email}
              </Link>
            ) : (
              order.email
            )}{" "}
            · {order.source}
          </p>
        </div>
        <StatusPill status={order.status} />
      </div>

      <div>
        <p className={ui.label}>Items</p>
        <div style={{ display: "grid", gap: 8 }}>
          {order.items.map((item) => (
            <div key={item.id} className={ui.box}>
              <div className={ui.panelHead}>
                <div>
                  <strong style={{ fontSize: 14 }}>{planLabel(item.plan)}</strong>
                  <span className={ui.subtle}>
                    {item.type === "TOP_UP" ? `Top-up for ${item.targetEsim ? formatIccid(item.targetEsim.iccid) : "—"}` : "New eSIM"} ·
                    attempts {item.attempts}
                  </span>
                  {item.esim && <span className={`${ui.subtle} ${ui.mono}`}>{formatIccid(item.esim.iccid)}</span>}
                  {item.fulfilment && (
                    <Link href={`${ADMIN_PATHS.fulfilment}?id=${item.fulfilment.id}`} className={ui.subtle} style={{ color: "var(--brand)" }}>
                      {humanize(item.fulfilment.status)} · open in Fulfilment
                    </Link>
                  )}
                </div>
                <StatusPill status={item.status} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className={ui.label}>Payment</p>
        <dl className={ui.kv}>
          {order.payments.length === 0 && (
            <>
              <dt>Paysera payment</dt>
              <dd>{order.source === "ADMIN" ? "None (complimentary)" : order.paymentRef ? "Not paid yet" : "—"}</dd>
            </>
          )}
          {order.payments.map((payment) => (
            <div key={payment.id} style={{ display: "contents" }}>
              <dt>Paysera payment</dt>
              <dd className={ui.mono} title={`${payment.providerPaymentId} · ${humanize(payment.status)}`}>
                {shortId(payment.providerPaymentId)}
              </dd>
            </div>
          ))}
          <dt>Coupon</dt>
          <dd>{order.coupon?.code ?? "—"}</dd>
          {order.refundableMinor > 0 && order.status === "PARTIALLY_REFUNDED" && (
            <>
              <dt>Refundable</dt>
              <dd>{formatMoney(order.refundableMinor, order.currency)}</dd>
            </>
          )}
          <dt className={ui.strong} style={{ color: "var(--ink)", fontSize: 15 }}>
            Total
          </dt>
          <dd style={{ fontSize: 20, fontWeight: 800 }}>{formatMoney(order.totalMinor, order.currency)}</dd>
        </dl>
      </div>

      <div>
        <p className={ui.label}>Timeline</p>
        <ol className={ui.timeline}>
          {order.timeline.map((event, i) => (
            <li key={i} data-tone={event.tone}>
              {event.label}
              <span className={ui.subtle}>
                {event.detail ? `${event.detail} · ` : ""}
                {formatDateTime(event.at)}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {none ? (
        <p className={ui.hint}>No actions available for this order.</p>
      ) : (
        <div className={ui.buttonGrid}>
          {actions.retry && (
            <ActionButton endpoint={`/admin/orders/${order.id}/retry`} variant="primary" success="Failed items queued for fulfilment">
              Retry fulfilment
            </ActionButton>
          )}
          {actions.resendEmail && (
            <ActionButton endpoint={`/admin/orders/${order.id}/resend-email`} success={`eSIM details sent to ${order.email}`}>
              Resend eSIM email
            </ActionButton>
          )}
          {actions.refund && (
            <RefundButton
              orderId={order.id}
              orderNumber={order.orderNumber}
              refundableMinor={order.refundableMinor}
              currency={order.currency}
            />
          )}
          {actions.cancel && (
            <ActionButton
              endpoint={`/admin/orders/${order.id}/cancel`}
              variant="danger"
              success={`${order.orderNumber} cancelled`}
              confirm={{
                title: `Cancel ${order.orderNumber}?`,
                text:
                  order.openIntents > 0
                    ? "The Paysera payment page is closed too, so the customer can’t pay it. This can’t be undone."
                    : "The order is marked cancelled and won’t be fulfilled. This can’t be undone.",
                action: "Cancel order",
              }}
            >
              Cancel order
            </ActionButton>
          )}
        </div>
      )}
    </aside>
  );
}
