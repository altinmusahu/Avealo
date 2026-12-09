import type { Metadata } from "next";
import Link from "next/link";
import { AdminChat, AutoRefresh } from "@/components/admin/AdminChat";
import { Empty, Pager } from "@/components/admin/ui";
import { ADMIN_PATHS, hrefWith, type QueryState } from "@/lib/admin/url";
import { formatRelative, initials } from "@/lib/format";
import { adminSupportService } from "@/server/container";
import { readSearchParams, supportQuery } from "@/server/modules/admin/admin.schema";
import { requireAdminPage } from "@/server/modules/auth/auth.guard";
import chat from "@/styles/admin/support.module.css";
import ui from "@/styles/admin/ui.module.css";

export const metadata: Metadata = { title: "Support chat" };

const TABS = [
  ["OPEN", "Open"],
  ["CLOSED", "Closed"],
] as const;

export default async function AdminSupportPage({ searchParams }: PageProps<"/admin/support">) {
  await requireAdminPage();
  const query = readSearchParams(supportQuery, await searchParams);
  const [list, detail] = await Promise.all([
    adminSupportService.list(query),
    query.id ? adminSupportService.get(query.id) : null,
  ]);
  const current: QueryState = { status: query.status === "OPEN" ? undefined : query.status, page: query.page > 1 ? query.page : undefined, id: query.id };
  const path = ADMIN_PATHS.support;

  return (
    <>
      <AutoRefresh seconds={15} />
      <div className={ui.topRight}>
        <h1 className={ui.title}>
          Support chat
          {list.counts.unread > 0 && <span className={ui.live}>{list.counts.unread} waiting</span>}
        </h1>
        <nav className={ui.segmented} aria-label="Status">
          {TABS.map(([status, label]) => (
            <Link
              key={status}
              href={hrefWith(path, current, { status: status === "OPEN" ? null : status, id: null })}
              aria-current={query.status === status ? "page" : undefined}
            >
              {label} · {list.counts[status]}
            </Link>
          ))}
        </nav>
      </div>

      <div className={chat.layout}>
        <section className={`${ui.cardFlush} ${chat.list}`}>
          {list.rows.length === 0 ? (
            <Empty>{query.status === "OPEN" ? "No open chats. New ones appear here." : "No closed chats yet."}</Empty>
          ) : (
            <ul className={chat.rows}>
              {list.rows.map((row) => (
                <li key={row.id}>
                  <Link
                    href={hrefWith(path, current, { id: row.id })}
                    scroll={false}
                    className={chat.row}
                    aria-current={row.id === query.id ? "true" : undefined}
                  >
                    <span className={ui.avatar}>{initials(row.name, row.email)}</span>
                    <span className={chat.rowText}>
                      <span className={chat.rowTop}>
                        <strong>{row.name}</strong>
                        <time dateTime={row.lastMessageAt.toISOString()}>{formatRelative(row.lastMessageAt)}</time>
                      </span>
                      <span className={chat.preview}>
                        {row.last?.sender === "AGENT" && "You: "}
                        {row.last?.body ?? ""}
                      </span>
                    </span>
                    {row.unread && <span className={chat.unreadDot} aria-label="Unread" />}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Pager path={path} current={current} page={list.page} pageSize={list.pageSize} total={list.total} />
        </section>

        {detail ? (
          <AdminChat
            key={detail.id}
            id={detail.id}
            name={detail.name}
            email={detail.email}
            customerHref={detail.user ? hrefWith(ADMIN_PATHS.customers, {}, { id: detail.user.id }) : null}
            startedAt={detail.createdAt.toISOString()}
            status={detail.status}
            messages={detail.messages}
          />
        ) : (
          <section className={`${ui.card} ${chat.placeholder}`}>
            <p>Select a chat to read and reply.</p>
          </section>
        )}
      </div>
    </>
  );
}
