import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/actions";
import { Empty, Pager, StatusPill } from "@/components/admin/ui";
import { shortId, WEBHOOK_SOURCE_LABELS } from "@/lib/admin/labels";
import { ADMIN_PATHS, hrefWith, type QueryState } from "@/lib/admin/url";
import { formatDate } from "@/lib/format";
import { adminWebhooksService } from "@/server/container";
import { readSearchParams, webhooksQuery } from "@/server/modules/admin/admin.schema";
import { DAY_MS } from "@/server/modules/admin/admin.shared";
import { requireAdminPage } from "@/server/modules/auth/auth.guard";
import ui from "@/styles/admin/ui.module.css";

export const metadata: Metadata = { title: "Webhooks" };

/** "2 Nov, 21:16:04" — webhooks need seconds. */
function stamp(date: Date) {
  const time = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return `${formatDate(date).replace(/ \d{4}$/, "")}, ${time}`;
}

const SOURCES = [
  [undefined, "All"],
  ["PAYSERA", "Paysera"],
  ["ESIM_PROVIDER", "eSIM provider"],
] as const;

export default async function AdminWebhooksPage({ searchParams }: PageProps<"/admin/webhooks">) {
  await requireAdminPage();
  const query = readSearchParams(webhooksQuery, await searchParams);
  const [list, detail] = await Promise.all([
    adminWebhooksService.list(query),
    query.id ? adminWebhooksService.get(query.id) : null,
  ]);
  const current: QueryState = { source: query.source, status: query.status, page: query.page > 1 ? query.page : undefined, id: query.id };
  const path = ADMIN_PATHS.webhooks;
  const listening = list.lastReceivedAt && Date.now() - list.lastReceivedAt.getTime() < DAY_MS;

  const tiles = [
    { status: undefined, label: "Received · 24h", value: list.stats.total, tone: undefined },
    { status: "PROCESSED", label: "Processed", value: list.stats.PROCESSED, tone: "green" },
    { status: "IGNORED", label: "Ignored", value: list.stats.IGNORED, tone: undefined },
    { status: "FAILED", label: "Failed", value: list.stats.FAILED, tone: list.stats.FAILED > 0 ? "red" : undefined },
  ] as const;

  return (
    <>
      <div className={ui.topRight}>
        <h1 className={ui.title}>
          Webhooks
          <span
            className={ui.live}
            data-idle={listening ? undefined : ""}
            title={list.lastReceivedAt ? `Last event ${stamp(list.lastReceivedAt)}` : "No events received yet"}
          >
            {listening ? "Listening" : "No events in 24h"}
          </span>
        </h1>
        <nav className={ui.segmented} aria-label="Source">
          {SOURCES.map(([source, label]) => (
            <Link
              key={label}
              href={hrefWith(path, current, { source: source ?? null, id: null })}
              aria-current={query.source === source ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>

      <nav className={ui.tiles} aria-label="Filter by status">
        {tiles.map((tile) => (
          <Link
            key={tile.label}
            href={hrefWith(path, current, { status: tile.status ?? null, id: null })}
            className={ui.tile}
            data-tone={tile.tone}
            aria-current={query.status === tile.status ? "page" : undefined}
          >
            {tile.label}
            <strong>{tile.value.toLocaleString("en-GB")}</strong>
          </Link>
        ))}
      </nav>

      <div className={detail ? ui.split : undefined}>
        <section className={ui.cardFlush}>
          {list.rows.length === 0 ? (
            <Empty>No webhook events match these filters.</Empty>
          ) : (
            <div className={ui.tableWrap}>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>Source</th>
                    <th>Status</th>
                    <th>External ID</th>
                    <th>Received</th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((event) => (
                    <tr key={event.id} data-selected={event.id === query.id || undefined}>
                      <td>
                        <Link
                          className={ui.rowLink}
                          style={{ color: "var(--ink)" }}
                          href={hrefWith(path, current, { id: event.id })}
                          scroll={false}
                        >
                          {event.type}
                        </Link>
                      </td>
                      <td>
                        <span className={ui.tag} style={{ textTransform: "none", fontFamily: "inherit" }}>
                          {WEBHOOK_SOURCE_LABELS[event.source]}
                        </span>
                      </td>
                      <td>
                        <StatusPill status={event.status} />
                      </td>
                      <td className={`${ui.mono} ${ui.muted}`} title={event.externalId}>
                        {shortId(event.externalId, 8, 2)}
                      </td>
                      <td className={`${ui.muted} ${ui.nowrap}`}>{stamp(event.receivedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager path={path} current={current} page={list.page} pageSize={list.pageSize} total={list.total} />
        </section>

        {detail && (
          <aside className={ui.panel} aria-label={detail.type}>
            <div className={ui.panelHead}>
              <div>
                <p className={ui.panelTitle}>{detail.type}</p>
                <p className={ui.subtle} title={detail.externalId}>
                  {WEBHOOK_SOURCE_LABELS[detail.source]} · {shortId(detail.externalId, 8, 2)}
                </p>
              </div>
              <StatusPill status={detail.status} />
            </div>

            {detail.error && (
              <p className={ui.alert}>
                <strong>Error</strong> · {detail.error}
              </p>
            )}

            <dl className={ui.row} style={{ margin: 0, fontSize: 13 }}>
              <div>
                <dt className={ui.muted}>Received</dt>
                <dd style={{ margin: 0, fontWeight: 700 }}>{stamp(detail.receivedAt)}</dd>
              </div>
              <div>
                <dt className={ui.muted}>Processed</dt>
                <dd style={{ margin: 0, fontWeight: 700 }}>{detail.processedAt ? stamp(detail.processedAt) : "—"}</dd>
              </div>
            </dl>

            <div>
              <p className={ui.label}>Payload</p>
              <pre className={ui.code}>{JSON.stringify(detail.payload, null, 2)}</pre>
            </div>

            {(detail.status === "FAILED" || detail.status === "IGNORED" || detail.status === "PROCESSED") && (
              <div className={ui.buttonGrid} style={{ gridTemplateColumns: "1.5fr 1fr" }}>
                <ActionButton
                  endpoint={`/admin/webhooks/${detail.id}/replay`}
                  variant="primary"
                  success="Queued for reprocessing"
                  confirm={
                    detail.status === "PROCESSED"
                      ? {
                          title: "Replay a processed event?",
                          text: "Its effects (payments, provisioning, usage) are applied again. Only do this if processing went wrong.",
                          action: "Replay event",
                        }
                      : undefined
                  }
                >
                  Replay event
                </ActionButton>
                {detail.status === "FAILED" && (
                  <ActionButton endpoint={`/admin/webhooks/${detail.id}/ignore`} success="Marked as ignored">
                    Mark ignored
                  </ActionButton>
                )}
              </div>
            )}
          </aside>
        )}
      </div>
    </>
  );
}
