import type { Metadata } from "next";
import Link from "next/link";
import { ToggleField } from "@/components/admin/actions";
import { NewPlanButton, PlanPriceEditor } from "@/components/admin/forms";
import { Empty, PageHeader, Pager, SearchForm } from "@/components/admin/ui";
import { dataLabel, humanize, planDestination } from "@/lib/admin/labels";
import { ADMIN_PATHS, hrefWith, type QueryState } from "@/lib/admin/url";
import { formatMoney } from "@/lib/format";
import { adminPlansService } from "@/server/container";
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

function margin(priceMinor: number | undefined, costMinor: number) {
  return priceMinor ? Math.round(((priceMinor - costMinor) / priceMinor) * 100) : null;
}

export default async function AdminPlansPage({ searchParams }: PageProps<"/admin/pricing">) {
  await requireAdminPage();
  const query = readSearchParams(plansQuery, await searchParams);
  const [list, detail, providers] = await Promise.all([
    adminPlansService.list(query),
    query.id ? adminPlansService.get(query.id) : null,
    adminPlansService.providers(),
  ]);
  const current: QueryState = { q: query.q, coverage: query.coverage, archived: query.archived, page: query.page > 1 ? query.page : undefined, id: query.id };
  const path = ADMIN_PATHS.plans;

  return (
    <>
      <PageHeader title="Plans & pricing">
        <button type="button" className={ui.btn} disabled title="No eSIM provider API is connected yet — add plans with “New plan”">
          Import from provider
        </button>
        <NewPlanButton providers={providers} />
      </PageHeader>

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
          <SearchForm current={current} placeholder="Slug, country or package code" />
        </div>
        <Link
          className={`${ui.btn} ${ui.small}`}
          href={hrefWith(path, current, { archived: query.archived ? null : "1", id: null })}
          aria-pressed={Boolean(query.archived)}
        >
          {query.archived ? "Show on sale" : "Show archived"}
        </Link>
      </div>

      <div className={detail ? ui.split : undefined}>
        <section className={ui.cardFlush}>
          {list.rows.length === 0 ? (
            <Empty>{query.archived ? "No archived plans." : "No plans match these filters."}</Empty>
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
                    <th className={ui.right}>Price EUR</th>
                    <th className={ui.right}>Margin</th>
                    <th>Featured</th>
                  </tr>
                </thead>
                <tbody>
                  {list.rows.map((plan) => {
                    const eur = plan.prices.find((p) => p.currency === "EUR")?.amountMinor;
                    const m = margin(eur, plan.costMinor);
                    return (
                      <tr key={plan.id} data-selected={plan.id === query.id || undefined}>
                        <td className={ui.nowrap}>
                          <Link className={ui.rowLink} href={hrefWith(path, current, { id: plan.id })} scroll={false}>
                            {plan.slug}
                          </Link>
                          <span className={ui.subtle}>
                            {plan.provider.name} · {plan.providerPackageCode}
                          </span>
                        </td>
                        <td>
                          <span className={ui.tag} data-tone={TIER_TONE[plan.tier]}>
                            {humanize(plan.tier)}
                          </span>
                        </td>
                        <td className={ui.muted}>{humanize(plan.coverage)}</td>
                        <td className={`${ui.strong} ${ui.nowrap}`}>{dataLabel(plan.dataMb)}</td>
                        <td className={ui.nowrap}>{plan.validityDays} days</td>
                        <td className={`${ui.right} ${ui.muted}`}>{formatMoney(plan.costMinor, "EUR")}</td>
                        <td className={`${ui.right} ${ui.strong}`}>{eur === undefined ? "—" : formatMoney(eur, "EUR")}</td>
                        <td
                          className={`${ui.right} ${ui.strong}`}
                          style={{ color: m === null ? undefined : m < 50 ? "var(--danger-deep)" : "var(--green-ink)" }}
                        >
                          {m === null ? "—" : `${m}%`}
                        </td>
                        <td>
                          {plan.archivedAt ? (
                            <span className={ui.tag}>Archived</span>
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
                {detail.validityDays} days
              </p>
            </div>
            {detail.archivedAt && <p className={ui.note}>Archived — not on sale. Restore it to sell it again.</p>}
            <PlanPriceEditor
              key={detail.id}
              planId={detail.id}
              prices={Object.fromEntries(detail.prices.map((p) => [p.currency, p.amountMinor]))}
              costMinor={detail.costMinor}
              archived={Boolean(detail.archivedAt)}
            />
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
