/** Small server-safe building blocks shared by the admin pages. */
import Link from "next/link";
import { humanize, statusTone, type Tone } from "@/lib/admin/labels";
import { hrefWith, type QueryState } from "@/lib/admin/url";
import styles from "@/styles/admin/ui.module.css";
import { SearchIcon } from "./icons";

export function StatusPill({ status, label, tone }: { status: string; label?: string; tone?: Tone }) {
  return (
    <span className={styles.pill} data-tone={tone ?? statusTone(status)}>
      {label ?? humanize(status)}
    </span>
  );
}

export function PageHeader({ title, children }: { title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>{title}</h1>
      {children && <div className={styles.actions}>{children}</div>}
    </header>
  );
}

/**
 * A GET search box: submits to the current page, keeping the other filters
 * as hidden fields. Works without JavaScript.
 */
export function SearchForm({
  current,
  placeholder,
  name = "q",
  children,
}: {
  current: QueryState;
  placeholder: string;
  name?: string;
  children?: React.ReactNode;
}) {
  const hidden = Object.entries(current).filter(
    ([key, value]) => key !== name && key !== "page" && key !== "id" && value !== undefined && value !== null && value !== "",
  );
  return (
    <form className={styles.toolbar} method="get" role="search">
      {hidden.map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={String(value)} />
      ))}
      <label className={styles.search}>
        <SearchIcon />
        <span className="visually-hidden">{placeholder}</span>
        <input
          className={styles.searchInput}
          type="search"
          name={name}
          defaultValue={(current[name] as string | undefined) ?? ""}
          placeholder={placeholder}
          autoComplete="off"
        />
      </label>
      {children}
    </form>
  );
}

export function Pager({
  path,
  current,
  page,
  pageSize,
  total,
}: {
  path: string;
  current: QueryState;
  page: number;
  pageSize: number;
  total: number;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const hasPrev = page > 1;
  const hasNext = to < total;
  return (
    <div className={styles.pager}>
      <span>
        Showing {from.toLocaleString("en-GB")}–{to.toLocaleString("en-GB")} of {total.toLocaleString("en-GB")}
      </span>
      <div>
        {hasPrev ? (
          <Link className={`${styles.btn} ${styles.small}`} href={hrefWith(path, current, { page: page - 1, id: null })}>
            Previous
          </Link>
        ) : (
          <button className={`${styles.btn} ${styles.small}`} disabled>
            Previous
          </button>
        )}
        {hasNext ? (
          <Link className={`${styles.btn} ${styles.small}`} href={hrefWith(path, current, { page: page + 1, id: null })}>
            Next
          </Link>
        ) : (
          <button className={`${styles.btn} ${styles.small}`} disabled>
            Next
          </button>
        )}
      </div>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className={styles.empty}>{children}</p>;
}

/** Tone for a data-usage bar: green, then amber, then brand when used up. */
export function UsageBar({ used, total }: { used: number; total: number | null }) {
  const ratio = total ? Math.min(1, used / total) : 0;
  const color = ratio >= 1 ? "var(--brand)" : ratio >= 0.6 ? "#d4900c" : "var(--green)";
  return (
    <div className={styles.bar} style={{ width: 110 }} aria-hidden="true">
      <span style={{ width: `${ratio * 100}%`, ["--bar" as string]: color }} />
    </div>
  );
}
