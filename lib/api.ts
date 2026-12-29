/**
 * Browser-side client for the `/api` routes. Same-origin `fetch` sends the
 * httpOnly session cookie automatically — no token handling in JS.
 *
 * Customer pages call it through useApi() (lib/i18n/client.tsx), so the
 * messages for a lost connection are in the visitor's language. The server
 * translates its own error messages (server/core/http.ts).
 */

export type ApiError = {
  code: string;
  message: string;
  /** Per-field messages from zod validation, keyed by input name. */
  fieldErrors: Record<string, string[] | undefined>;
};

export type ApiRequest = { method?: string; body?: unknown };

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export async function api<T = unknown>(
  path: string,
  { method, body, fallback }: ApiRequest & { fallback?: { network: string; generic: string } } = {},
): Promise<ApiResult<T>> {
  let res: Response;
  try {
    // Trailing slash matches `trailingSlash: true`, saving a 308 redirect per call.
    res = await fetch(`/api${path.replace(/\/?(\?|$)/, "/$1")}`, {
      method: method ?? (body === undefined ? "GET" : "POST"),
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return failure("NETWORK_ERROR", fallback?.network ?? "Can’t reach Avealo — check your connection and try again");
  }

  if (res.status === 204) return { ok: true, data: undefined as T };
  const json = await res.json().catch(() => null);
  if (res.ok) return { ok: true, data: json?.data as T };

  const error = json?.error;
  return failure(
    error?.code ?? "INTERNAL_ERROR",
    error?.message ?? fallback?.generic ?? "Something went wrong — please try again",
    error?.details?.fieldErrors,
  );
}

function failure(code: string, message: string, fieldErrors = {}): ApiResult<never> {
  return { ok: false, error: { code, message, fieldErrors } };
}

/** Only same-site paths are allowed as post-login destinations (no open redirects). */
export function safeNextPath(next: unknown, fallback = "/account/esims/") {
  // "//x" and "/\x" are protocol-relative URLs to another host.
  const isLocal = typeof next === "string" && /^\/(?![/\\])/.test(next);
  return isLocal ? next : fallback;
}
