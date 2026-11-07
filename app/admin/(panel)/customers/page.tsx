import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton, AutoSubmitSelect } from "@/components/admin/actions";
import { CreateOrderButton, DeleteUserButton } from "@/components/admin/forms";
import { DownloadIcon } from "@/components/admin/icons";
import { Empty, PageHeader, Pager, SearchForm, StatusPill } from "@/components/admin/ui";
import { shortId } from "@/lib/admin/labels";
import { ADMIN_PATHS, hrefWith, type QueryState } from "@/lib/admin/url";
import { formatDate, formatMoney, initials } from "@/lib/format";
import { adminCustomersService, adminOrdersService } from "@/server/container";
import { customersQuery, readSearchParams } from "@/server/modules/admin/admin.schema";
import type { Ltv } from "@/server/modules/admin/customers.service";
import { requireAdminPage } from "@/server/modules/auth/auth.guard";
import ui from "@/styles/admin/ui.module.css";

export const metadata: Metadata = { title: "Customers" };

const AVATAR_COLORS = ["#e4e7f6", "#fdecc8", "#dff3e8", "#e8e1fb", "#dbeefb", "#fbe1e6"];

function avatarColor(id: string) {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

/** Sign-in methods: Google "G", Apple "A", email + password "@". */
function Methods({ providers }: { providers: string[] }) {
  const unique = [...new Set(providers)];
  return (
    <span className={ui.methods}>
      {unique.map((p) => (
        <span
          key={p}
          className={ui.method}
          data-tone={p === "apple" ? "dark" : undefined}
          title={p === "credential" ? "Email & password" : p.charAt(0).toUpperCase() + p.slice(1)}
        >
          {p === "credential" ? "@" : p === "google" ? "G" : p === "apple" ? "A" : p.charAt(0).toUpperCase()}
        </span>
      ))}
    </span>
  );
}

function LtvText({ ltv }: { ltv: Ltv }) {
  if (!ltv) return <>—</>;
  return (
    <>
      {formatMoney(ltv.amountMinor, ltv.currency)}
      {ltv.otherCurrencies > 0 && <span className={ui.muted}> +{ltv.otherCurrencies}</span>}
    </>
  );
}

export default async function AdminCustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  const admin = await requireAdminPage();
  const query = readSearchParams(customersQuery, await searchParams);
  const [list, detail, plans] = await Promise.all([
    adminCustomersService.list(query),
    query.id ? adminCustomersService.get(query.id) : null,
    adminOrdersService.planOptions(),
  ]);
  const current: QueryState = { q: query.q, role: query.role, email: query.email, page: query.page > 1 ? query.page : undefined, id: query.id };
  const path = ADMIN_PATHS.customers;

  return (
    <>
      <PageHeader title="Customers">
        <a className={ui.btn} href={hrefWith("/api/admin/customers/export/", { ...current, page: null, id: null })} download>
          <DownloadIcon />
          Export CSV
        </a>
      </PageHeader>

      <SearchForm current={current} placeholder="Name, email or Stripe customer ID">
        <AutoSubmitSelect name="role" defaultValue={query.role ?? ""} aria-label="Role">
          <option value="">All roles</option>
          <option value="CUSTOMER">Customers</option>
          <option value="ADMIN">Admins</option>
        </AutoSubmitSelect>
        <AutoSubmitSelect name="email" defaultValue={query.email ?? ""} aria-label="Email status">
          <option value="">Any email status</option>
          <option value="verified">Verified</option>
          <option value="unverified">Unverified</option>
        </AutoSubmitSelect>
      </SearchForm>

      <div className={detail ? ui.split : undefined}>
        <section className={ui.cardFlush}>
          {list.rows.length === 0 ? (
            <Empty>No customers match these filters.</Empty>
          ) : (
            <div className={ui.tableWrap}>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Role</th>
                    <th>Sign-in</th>
                    <th>Currency</th>
                    <th>Orders</th>
                    <th className={ui.right}>Lifetime value</th>
                    <th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((user) => (
                    <tr key={user.id} data-selected={user.id === query.id || undefined}>
                      <td>
                        <Link href={hrefWith(path, current, { id: user.id })} className={`${ui.person} ${ui.stretch}`} scroll={false}>
                          <span className={ui.avatar} style={{ ["--avatar" as string]: avatarColor(user.id) }}>
                            {initials(user.name, user.email)}
                          </span>
                          <span style={{ minWidth: 0 }}>
                            <strong>{user.name ?? "—"}</strong>
                            <span className={ui.subtle}>{user.email}</span>
                          </span>
                        </Link>
                      </td>
                      <td>
                        <span className={ui.tag} data-tone={user.role === "ADMIN" ? "dark" : undefined}>
                          {user.role === "ADMIN" ? "Admin" : "Customer"}
                        </span>
                      </td>
                      <td>
                        <Methods providers={user.accounts.map((a) => a.providerId)} />
                      </td>
                      <td className={ui.muted}>{user.preferredCurrency}</td>
                      <td>{user._count.orders}</td>
                      <td className={`${ui.right} ${ui.strong} ${ui.nowrap}`}>
                        <LtvText ltv={user.ltv} />
                      </td>
                      <td className={`${ui.muted} ${ui.nowrap}`}>{formatDate(user.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager path={path} current={current} page={list.page} pageSize={list.pageSize} total={list.total} />
        </section>

        {detail && (
          <aside className={ui.panel} aria-label={detail.name ?? detail.email}>
            <div className={ui.person} style={{ alignItems: "flex-start" }}>
              <span className={`${ui.avatar} ${ui.avatarLg}`} style={{ ["--avatar" as string]: avatarColor(detail.id) }}>
                {initials(detail.name, detail.email)}
              </span>
              <div style={{ minWidth: 0 }}>
                <p style={{ fontSize: 17, fontWeight: 800 }}>{detail.name ?? "No name"}</p>
                <p className={ui.subtle} style={{ wordBreak: "break-all" }}>
                  {detail.email}
                </p>
                <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                  <span className={ui.tag} data-tone={detail.role === "ADMIN" ? "dark" : undefined}>
                    {detail.role === "ADMIN" ? "Admin" : "Customer"}
                  </span>
                  <StatusPill
                    status={detail.emailVerified ? "VERIFIED" : "UNVERIFIED"}
                    tone={detail.emailVerified ? "green" : "amber"}
                  />
                </div>
              </div>
            </div>

            <div className={ui.stats}>
              <Link className={ui.stat} href={`${ADMIN_PATHS.orders}?q=${encodeURIComponent(detail.email)}`}>
                <small>Orders</small>
                <strong>{detail._count.orders}</strong>
              </Link>
              <Link className={ui.stat} href={`${ADMIN_PATHS.esims}?q=${encodeURIComponent(detail.email)}`}>
                <small>eSIMs</small>
                <strong>{detail._count.esims}</strong>
              </Link>
              <div className={ui.stat}>
                <small>LTV</small>
                <strong style={{ fontSize: 15 }}>
                  <LtvText ltv={detail.ltv} />
                </strong>
              </div>
            </div>

            <dl className={ui.kv}>
              <dt>Stripe customer</dt>
              <dd className={ui.mono} title={detail.stripeCustomerId ?? undefined}>
                {detail.stripeCustomerId ? shortId(detail.stripeCustomerId, 6, 4) : "—"}
              </dd>
              <dt>Locale · currency</dt>
              <dd>
                {detail.locale} · {detail.preferredCurrency}
              </dd>
              <dt>Active sessions</dt>
              <dd>{detail.activeSessions}</dd>
              <dt>Push devices</dt>
              <dd>{detail.devices}</dd>
              <dt>Joined</dt>
              <dd>{formatDate(detail.createdAt)}</dd>
            </dl>

            <div className={ui.buttonGrid}>
              <div className={ui.wide}>
                <CreateOrderButton plans={plans} email={detail.email} label="Create order for customer" block />
              </div>
              <button
                type="button"
                className={ui.btn}
                disabled
                title="Password reset emails aren’t built yet — the customer can contact support"
              >
                Send password reset
              </button>
              {detail.id === admin.id ? (
                <p className={`${ui.hint} ${ui.wide}`}>This is your account — role, sessions and deletion are managed by another admin.</p>
              ) : (
                <>
                  <ActionButton
                    endpoint={`/admin/customers/${detail.id}/sessions`}
                    method="DELETE"
                    success="Signed out on every device"
                    confirm={{
                      title: "Revoke all sessions?",
                      text: `${detail.email} is signed out on every device and has to log in again.`,
                      action: "Revoke sessions",
                    }}
                  >
                    Revoke sessions
                  </ActionButton>
                  <ActionButton
                    endpoint={`/admin/customers/${detail.id}`}
                    method="PATCH"
                    body={{ role: detail.role === "ADMIN" ? "CUSTOMER" : "ADMIN" }}
                    success={detail.role === "ADMIN" ? "Admin access removed" : "Admin access granted"}
                    confirm={
                      detail.role === "ADMIN"
                        ? {
                            title: "Remove admin access?",
                            text: `${detail.email} loses access to this panel and is signed out everywhere.`,
                            action: "Remove admin",
                          }
                        : {
                            title: "Make this user an admin?",
                            text: `${detail.email} gets full access to this panel: orders, refunds, customers and pricing. They’re signed out everywhere and sign in again at this address.`,
                            action: "Make admin",
                          }
                    }
                  >
                    {detail.role === "ADMIN" ? "Remove admin" : "Make admin"}
                  </ActionButton>
                  <DeleteUserButton userId={detail.id} email={detail.email} />
                </>
              )}
            </div>
          </aside>
        )}
      </div>
      {query.id && !detail && <p className={ui.note} style={{ marginTop: 16 }}>That customer no longer exists.</p>}
    </>
  );
}
