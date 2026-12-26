import "server-only";

/**
 * Codes that come with a plain 4xx and mean Keepgo refused before doing
 * anything. For a charging call, everything else (timeouts, 5xx, a 200 without
 * "ack": "success", unlisted codes) has an unknown outcome and must be checked
 * before the request is ever repeated.
 */
const NOT_PERFORMED = new Set([
  "unauthenticated",
  "forbidden",
  "account_suspended",
  "rate_limited",
  "idempotency_key_invalid",
  "not_found",
  "method_not_allowed",
  "validation_failed",
  "invalid_country_code",
  "async_order_required",
  "order_limit_exceeded",
  "bundle_type_not_available",
  "billing_protection_exceeded",
  "first_top_up_required",
]);

/** Our prepaid balance (or its limits) stopped the purchase. */
const BALANCE = new Set([
  "payment_failed",
  "payment_method_missing",
  "first_top_up_required",
  "billing_protection_exceeded",
  "partner_payments_disabled",
]);

/** The account or its keys are the problem, so every purchase would fail the same way. */
const ACCOUNT = new Set(["unauthenticated", "forbidden", "account_suspended"]);

export class KeepgoError extends Error {
  constructor(
    message: string,
    /** Keepgo's machine-readable code; null when it sent none (or there was no answer at all). */
    readonly code: string | null,
    /** HTTP status; null when no answer arrived. */
    readonly status: number | null,
    /** X-Request-Id, to quote to Keepgo support. */
    readonly requestId: string | null = null,
    readonly retryAfterMs: number | null = null,
  ) {
    super(message);
    this.name = "KeepgoError";
  }

  /** True only when Keepgo certainly didn't carry the request out. */
  get notPerformed() {
    if (this.status === null || this.status < 400 || this.status >= 500) return false;
    if (this.code === null) return this.status === 401 || this.status === 429;
    return NOT_PERFORMED.has(this.code);
  }

  get isRateLimit() {
    return this.status === 429;
  }

  /** The first call with this key is still running at Keepgo. */
  get isInFlight() {
    return this.code === "idempotency_conflict";
  }

  get isBalance() {
    return this.code !== null && BALANCE.has(this.code);
  }

  get isAccount() {
    return this.status === 401 || (this.code !== null && ACCOUNT.has(this.code));
  }
}

/** Thrown before any request is made: no credentials, or purchases are switched off. */
export class KeepgoDisabledError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "KeepgoDisabledError";
  }
}

/** "89345…3456": enough to recognise a line in the logs, not to look it up. */
export const maskIccid = (iccid: string) => (iccid.length > 8 ? `${iccid.slice(0, 4)}…${iccid.slice(-4)}` : "…");

/** Removes activation codes and full ICCIDs from text that is logged or stored as an error. */
export const redact = (text: string) =>
  text.replace(/LPA:[^\s"',}]+/gi, "LPA:[hidden]").replace(/\b89\d{16,18}\b/g, (iccid) => maskIccid(iccid));
