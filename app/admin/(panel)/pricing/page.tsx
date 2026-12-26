import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton, ToggleField } from "@/components/admin/actions";
import { PlanPriceEditor, SettingsButton } from "@/components/admin/forms";
import { Empty, PageHeader, Pager, SearchForm } from "@/components/admin/ui";
import { dataLabel, humanize, planDestination } from "@/lib/admin/labels";
import { ADMIN_PATHS, hrefWith, type QueryState } from "@/lib/admin/url";
import { formatDateTime, formatMoney, validityLabel } from "@/lib/format";
import { adminFulfilmentService, adminPlansService } from "@/server/container";
import { plansQuery, readSearchParams } from "@/server/modules/admin/admin.schema";
import { requireAdminPage } from "@/server/modules/auth/auth.guard";
import ui from "@/styles/admin/ui.module.css";

export const metadata: Metadata = { title: "Plans & pricing" };

const TIER_TONE: Record<string, string | undefined> = { WEEKEND: "sun", EXPLORER: "soft", NOMAD: "dark" };
const COVERAGES = [
  [undefined, "All"],
  ["COUNTRY", "Country"],
  ["REGIONAL", "Regional"],
  ["GLOBAL", "Global"],
] as const;

/** Profit on top of the cost, before payment fees: 20% markup reads "20%". */
function markup(priceMinor: number | undefined, costMinor: number) {
  return priceMinor && costMinor ? Math.round(((priceMinor - costMinor) / costMinor) * 100) : null;
}

export default async function AdminPlansPage({ searchParams }: PageProps<"/admin/pricing">) {
  await requireAdminPage();
  const query = readSearchParams(plansQuery, await searchParams);
  const [list, detail, settings, health] = await Promise.all([
    adminPlansService.list(query),
    query.id ? adminPlansService.get(query.id) : null,
    adminPlansService.settings(),
    adminFulfilmentService.health(),
  ]);
  const current: QueryState = { q: query.q, coverage: query.coverage, archived: query.archived, page: query.page > 1 ? query.page : undefined, id: query.id };
  const path = ADMIN_PATHS.plans;

  return (
    <>
      <PageHeader title="Plans & pricing">
        <ActionButton endpoint="/admin/catalogue/sync" success="The worker is reading Keepgo’s bundles now">
          Sync with Keepgo
        </ActionButton>
        <SettingsButton settings={settings} />
      </PageHeader>

      <p className={ui.hint} style={{ marginBottom: 14 }}>
        Prices are Keepgo’s cost plus {settings.markupBps / 100}%, in US dollars.{" "}
        {health.catalogueSyncedAt
          ? `Last read from Keepgo ${formatDateTime(health.catalogueSyncedAt)}.`
          : "Not read from Keepgo yet: customers see these plans, but can’t buy them until the worker has."}
      </p>

      <div className={ui.toolbar} style={{ alignItems: "center" }}>
        <nav className={ui.segmented} aria-label="Coverage">
          {COVERAGES.map(([coverage, label]) => (
            <Link
              key={label}
              href={hrefWith(path, current, { coverage: coverage ?? null, id: null })}
              aria-current={query.coverage === coverage ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div style={{ flex: "1 1 280px" }}>
          <SearchForm current={current} placeholder="Country, bundle, slug or package code" />
        </div>
        <Link
          className={`${ui.btn} ${ui.small}`}
          href={hrefWith(path, current, { archived: query.archived ? null : "1", id: null })}
          aria-pressed={Boolean(query.archived)}
        >
          {query.archived ? "Show on sale" : "Show off sale"}
        </Link>
      </div>

      <div className={detail ? ui.split : undefined}>
        <section className={ui.cardFlush}>
          {list.rows.length === 0 ? (
            <Empty>{query.archived ? "Nothing is off sale." : "No plans match these filters."}</Empty>
          ) : (
            <div className={ui.tableWrap}>
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Plan</th>
                    <th>Tier</th>
                    <th>Coverage</th>
                    <th>Data</th>
                    <th>Validity</th>
                    <th className={ui.right}>Cost</th>
                    <th className={ui.right}>Price</th>
                    <th className={ui.right}>Markup</th>
                    <th>Featured</th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((plan) => {
                    const price = plan.prices.find((p) => p.currency === "USD")?.amountMinor;
                    const m = markup(price, plan.costMinor);
                    return (
                      <tr key={plan.id} data-selected={plan.id === query.id || undefined}>
                        <td className={ui.nowrap}>
                          <Link className={ui.rowLink} href={hrefWith(path, current, { id: plan.id })} scroll={false}>
                            {plan.slug}
                          </Link>
                          <span className={ui.subtle}>
                            {plan.bundle?.name ?? plan.provider.name}
                            {plan.priceOverrideMinor !== null && " · fixed price"}
                          </span>
                        </td>
                        <td>
                          <span className={ui.tag} data-tone={TIER_TONE[plan.tier]}>
                            {humanize(plan.tier)}
                          </span>
                        </td>
                        <td className={ui.muted}>{humanize(plan.coverage)}</td>
                        <td className={`${ui.strong} ${ui.nowrap}`}>{dataLabel(plan.dataMb)}</td>
                        <td className={ui.nowrap}>{validityLabel(plan.validityDays)}</td>
                        <td className={`${ui.right} ${ui.muted}`}>{formatMoney(plan.costMinor, "USD")}</td>
                        <td className={`${ui.right} ${ui.strong}`}>{price === undefined ? "—" : formatMoney(price, "USD")}</td>
                        <td
                          className={`${ui.right} ${ui.strong}`}
                          style={{ color: m === null ? undefined : m <= 0 ? "var(--danger-deep)" : "var(--green-ink)" }}
                        >
                          {m === null ? "—" : `${m}%`}
                        </td>
                        <td>
                          {plan.archivedAt || plan.withdrawnAt ? (
                            <span className={ui.tag}>{plan.archivedAt ? "Archived" : "Gone at supplier"}</span>
                          ) : plan.saleBlocked ? (
                            <span className={ui.tag} title="It would sell at a loss after payment fees">
                              Blocked: loss
                            </span>
                          ) : plan.bundle?.kycRequired ? (
                            <span className={ui.tag} title="Keepgo asks for an identity check, which the shop doesn’t support">
                              Needs ID check
                            </span>
                          ) : (
                            <ToggleField
                              endpoint={`/admin/plans/${plan.id}`}
                              field="isFeatured"
                              checked={plan.isFeatured}
                              label={`Feature ${plan.slug}`}
                            />
                          )}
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

        {detail && (
          <aside className={ui.panel} aria-label={detail.slug}>
            <div>
              <p className={ui.panelTitle}>{detail.slug}</p>
              <p className={ui.subtle}>
                {humanize(detail.coverage)} · {planDestination(detail)}
                {detail._count.countries > 1 ? ` (${detail._count.countries} countries)` : ""} · {dataLabel(detail.dataMb)} ·{" "}
                {validityLabel(detail.validityDays)}
              </p>
            </div>
            {detail.archivedAt && <p className={ui.note}>Archived — not on sale. Restore it to sell it again.</p>}
            {detail.withdrawnAt && !detail.archivedAt && <p className={ui.note}>Keepgo no longer sells this, so it’s off sale.</p>}
            {detail.saleBlocked && <p className={ui.note}>Off sale: after payment fees it would sell at a loss.</p>}
            {detail.bundle && (
              <PlanPriceEditor
                key={detail.id}
                planId={detail.id}
                priceMinor={detail.prices.find((p) => p.currency === "USD")?.amountMinor ?? null}
                overrideMinor={detail.priceOverrideMinor}
                costMinor={detail.costMinor}
                allowBelowCost={detail.allowBelowCost}
                bundle={detail.bundle}
                shopMarkupBps={settings.markupBps}
                archived={Boolean(detail.archivedAt)}
              />
            )}
            <dl className={ui.kv}>
              <dt>Provider</dt>
              <dd>{detail.provider.name}</dd>
              <dt>Provider package</dt>
              <dd className={ui.mono}>{detail.providerPackageCode}</dd>
              <dt>Sold last 30 days</dt>
              <dd>{detail.soldLast30Days.toLocaleString("en-GB")}</dd>
            </dl>
          </aside>
        )}
      </div>
    </>
  );
}
