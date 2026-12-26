import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton, AutoSubmitSelect } from "@/components/admin/actions";
import { PromptButton } from "@/components/admin/forms";
import { Empty, PageHeader, Pager, SearchForm, StatusPill, UsageBar } from "@/components/admin/ui";
import { dataLabel, humanize, planDestination, planProduct, statusTone } from "@/lib/admin/labels";
import { ADMIN_PATHS, hrefWith, type QueryState } from "@/lib/admin/url";
import { formatData, formatDate, formatIccid } from "@/lib/format";
import { adminEsimsService } from "@/server/container";
import { esimsQuery, readSearchParams } from "@/server/modules/admin/admin.schema";
import { canBlock } from "@/server/modules/admin/esims.service";
import { requireAdminPage } from "@/server/modules/auth/auth.guard";
import ui from "@/styles/admin/ui.module.css";

export const metadata: Metadata = { title: "eSIMs" };

const STATUSES = ["PROVISIONING", "READY", "ACTIVE", "DEPLETED", "EXPIRED", "CANCELLED"] as const;

export default async function AdminEsimsPage({ searchParams }: PageProps<"/admin/esims">) {
  await requireAdminPage();
  const query = readSearchParams(esimsQuery, await searchParams);
  const list = await adminEsimsService.list(query);
  const current: QueryState = { q: query.q, status: query.status, provider: query.provider, page: query.page > 1 ? query.page : undefined };
  const path = ADMIN_PATHS.esims;

  return (
    <>
      <PageHeader title="eSIMs" />

      <nav className={ui.tiles} aria-label="Filter by status">
        <Link href={hrefWith(path, current, { status: null })} className={ui.tile} aria-current={!query.status ? "page" : undefined}>
          <span className={ui.tag} data-tone="dark">
            All
          </span>
          <strong>{(list.counts.ALL ?? 0).toLocaleString("en-GB")}</strong>
        </Link>
        {STATUSES.map((status) => (
          <Link
            key={status}
            href={hrefWith(path, current, { status })}
            className={ui.tile}
            aria-current={query.status === status ? "page" : undefined}
          >
            <span className={ui.pill} data-tone={statusTone(status)}>
              {humanize(status)}
            </span>
            <strong>{(list.counts[status] ?? 0).toLocaleString("en-GB")}</strong>
          </Link>
        ))}
      </nav>

      <SearchForm current={current} placeholder="ICCID, customer email or order #">
        <AutoSubmitSelect name="provider" defaultValue={query.provider ?? ""} aria-label="Provider">
          <option value="">All providers</option>
          {list.providers.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.name}
            </option>
          ))}
        </AutoSubmitSelect>
      </SearchForm>

      <section className={ui.cardFlush}>
        {list.rows.length === 0 ? (
          <Empty>No eSIMs match these filters.</Empty>
        ) : (
          <div className={ui.tableWrap}>
            <table className={ui.table}>
              <thead>
                <tr>
                  <th>ICCID</th>
                  <th>Customer</th>
                  <th>Plan</th>
                  <th>Provider</th>
                  <th>Status</th>
                  <th>Data used</th>
                  <th>Expires</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {list.rows.map((esim) => {
                  const { plan, order } = esim.orderItem;
                  const extraMb = esim.dataTotalMb !== null && plan.dataMb !== null ? esim.dataTotalMb - plan.dataMb : 0;
                  return (
                    <tr key={esim.id}>
                      <td className={`${ui.mono} ${ui.nowrap}`}>{formatIccid(esim.iccid)}</td>
                      <td>{esim.user?.email ?? order.email}</td>
                      <td className={ui.nowrap}>
                        <strong>{planDestination(plan)}</strong>
                        <span className={ui.subtle}>
                          {planProduct(plan).replace(" ", " · ")}
                          {extraMb > 0 ? ` + ${dataLabel(extraMb)}` : ""}
                        </span>
                      </td>
                      <td className={ui.muted}>{esim.provider.name}</td>
                      <td>
                        <StatusPill status={esim.status} />
                        {esim.blockedAt && <span className={ui.subtle}>Blocked {formatDate(esim.blockedAt)}</span>}
                      </td>
                      <td className={ui.nowrap}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <UsageBar used={esim.dataUsedMb} total={esim.dataTotalMb} />
                          <span className={ui.subtle} style={{ margin: 0 }}>
                            {formatData(esim.dataUsedMb)} / {esim.dataTotalMb === null ? "∞" : formatData(esim.dataTotalMb)}
                          </span>
                        </div>
                      </td>
                      <td className={`${ui.muted} ${ui.nowrap}`}>{esim.expiresAt ? formatDate(esim.expiresAt) : "—"}</td>
                      <td>
                        <Link className={`${ui.btn} ${ui.small}`} href={`${ADMIN_PATHS.orders}?q=${encodeURIComponent(order.orderNumber)}&id=${order.id}`}>
                          {order.orderNumber}
                        </Link>
                        {esim.provider.slug === "keepgo" && <EsimActions esim={esim} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager path={path} current={current} page={list.page} pageSize={list.pageSize} total={list.total} />
      </section>
    </>
  );
}

type Row = Awaited<ReturnType<typeof adminEsimsService.list>>["rows"][number];

function EsimActions({ esim }: { esim: Row }) {
  const endpoint = `/admin/esims/${esim.id}`;
  const refund = esim.supplierRefunds[0];
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
      <ActionButton endpoint={endpoint} body={{ action: "refresh" }} size="small" success="Usage refreshed">
        Refresh
      </ActionButton>
      {canBlock(esim) &&
        (esim.blockedAt ? (
          <ActionButton
            endpoint={endpoint}
            body={{ action: "restore" }}
            size="small"
            success="eSIM restored"
            confirm={{ title: "Restore this eSIM?", text: "The customer can use its data again.", action: "Restore" }}
          >
            Restore
          </ActionButton>
        ) : (
          <PromptButton
            endpoint={endpoint}
            body={{ action: "block" }}
            field="reason"
            label="Block…"
            title="Block this eSIM?"
            text="The customer loses the connection straight away. You can restore it later."
            inputLabel="Reason"
            success="eSIM blocked"
            danger
          />
        ))}
      {!refund || refund.status === "REJECTED" ? (
        <PromptButton
          endpoint={endpoint}
          body={{ action: "supplier-refund" }}
          field="reason"
          label="Claim from Keepgo…"
          title="Ask Keepgo for our money back?"
          text="Keepgo reviews this by hand. It doesn’t refund the customer: do that from the order."
          inputLabel="Reason"
          success="Refund requested from Keepgo"
          checkbox={{ field: "installed", label: "The customer has installed this eSIM" }}
        />
      ) : (
        <SupplierRefund refund={refund} />
      )}
    </div>
  );
}

/** Keepgo tells us by email how a refund ended; an admin records it here. */
function SupplierRefund({ refund }: { refund: Row["supplierRefunds"][number] }) {
  const endpoint = `/admin/supplier-refunds/${refund.id}`;
  return (
    <>
      <span className={ui.tag} title={refund.keepgoRefundId ?? undefined}>
        Keepgo refund: {humanize(refund.status).toLowerCase()}
      </span>
      {refund.status !== "CREDITED" && (
        <>
          <ActionButton endpoint={endpoint} method="PATCH" body={{ status: "CREDITED" }} size="small" success="Marked as credited">
            Credited
          </ActionButton>
          <ActionButton endpoint={endpoint} method="PATCH" body={{ status: "REJECTED" }} size="small" success="Marked as rejected">
            Rejected
          </ActionButton>
        </>
      )}
    </>
  );
}
