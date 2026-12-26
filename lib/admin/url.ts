/**
 * Admin panel links. Paths are admin-host paths ("/orders/"), which proxy.ts
 * rewrites to the internal app/admin tree — never link to "/admin/…".
 */
export const ADMIN_PATHS = {
  overview: "/",
  orders: "/orders/",
  fulfilment: "/fulfilment/",
  esims: "/esims/",
  customers: "/customers/",
  support: "/support/",
  plans: "/pricing/",
  coupons: "/coupons/",
  webhooks: "/webhooks/",
  login: "/login/",
} as const;

export type QueryValue = string | number | null | undefined;
export type QueryState = Record<string, QueryValue>;

/**
 * Builds `path?query` from the current filters plus overrides. A null or
 * empty override removes the key. Changing a filter resets `page`; selecting
 * a row (`id`) or paging keeps it.
 */
export function hrefWith(path: string, current: QueryState, overrides: QueryState = {}) {
  const merged: QueryState = { ...current, ...overrides };
  const changesFilter = Object.keys(overrides).some((key) => key !== "page" && key !== "id");
  if (changesFilter && !("page" in overrides)) delete merged.page;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value === null || value === undefined || value === "") continue;
    params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
