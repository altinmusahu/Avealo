import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@/lib/generated/prisma/client";
import { EsimStatus, FulfilmentKind, FulfilmentState, FulfilmentStatus } from "@/lib/generated/prisma/enums";
import { planLabel } from "@/lib/admin/labels";
import { isUniqueViolation, planSummarySelect } from "@/server/modules/admin/admin.shared";
import type { KeepgoClient } from "@/server/modules/keepgo/client";
import { KeepgoDisabledError, KeepgoError, maskIccid } from "@/server/modules/keepgo/errors";
import { keepgoDate, type LineListItem, type NewLine } from "@/server/modules/keepgo/schemas";
import type { Alerts } from "./alerts";
import { withLease } from "./lease";
import { BUYABLE_ORDER, settleOrder } from "./queue";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Held during every purchase and every check of an unclear one, so they never overlap across workers. */
const CHARGE_LEASE = "keepgo:charge";
/** Longer than a purchase can take (the client gives up after two minutes). */
const LEASE_MS = 5 * MINUTE;

/** Keepgo remembers a successful request for 24 hours; after that a repeat would buy again. */
const KEY_LIFETIME_MS = 23 * HOUR;
/** A purchase that left no line and no charge for this long didn't happen. */
const SETTLE_MS = 10 * MINUTE;
const MAX_CHECKS = 7;
/** Our clock and Keepgo's may differ a little. */
const CLOCK_SLACK_MS = 2 * MINUTE;
/** Keepgo gives up on an asynchronous order after 7 days. */
const MAX_PROCESSING_MS = 8 * DAY;
/** How many pages of lines a check reads before it admits it can't see everything. */
const MAX_LINE_PAGES = 15;

const CREATE = "/line/create";
const CREATE_ASYNC = "/line/create_async";

const fulfilmentSelect = {
  id: true,
  kind: true,
  status: true,
  idempotencyKey: true,
  endpoint: true,
  body: true,
  iccid: true,
  keepgoRequestId: true,
  uncertain: true,
  lastErrorCode: true,
  firstSentAt: true,
  lastSentAt: true,
  resentAt: true,
  checks: true,
  nextAttemptAt: true,
  createdAt: true,
  orderItem: {
    select: {
      id: true,
      orderId: true,
      targetEsimId: true,
      order: { select: { orderNumber: true, userId: true } },
      plan: { select: { ...planSummarySelect, bundleId: true, supplierMb: true, voiceMinutes: true, smsCount: true, costMinor: true, providerId: true, bundle: true } },
    },
  },
} satisfies Prisma.FulfilmentSelect;
export type FulfilmentRow = Prisma.FulfilmentGetPayload<{ select: typeof fulfilmentSelect }>;

/** States that a successful answer may still complete. */
const OPEN: FulfilmentState[] = [
  FulfilmentState.PENDING,
  FulfilmentState.SUBMITTING,
  FulfilmentState.PROCESSING,
  FulfilmentState.UNKNOWN,
  FulfilmentState.AWAITING_BALANCE,
  FulfilmentState.NEEDS_REVIEW,
];

type Delivered = { transactionId?: string | null; dataBundleId?: number | null; requestId?: string | null };

/** What Keepgo's records say about a purchase we got no clear answer to. */
type Evidence =
  | { found: "line"; iccid: string }
  | { found: "refill"; dataBundleId: number | null }
  | { found: "nothing" }
  | { found: "unclear"; why: string };

/**
 * Buys from Keepgo, one purchase at a time.
 *
 *   submitNext        PENDING → SUBMITTING → FULFILLED, PROCESSING, UNKNOWN…
 *   pollProcessing    asks for the result of asynchronous orders
 *   resolveUnknown    looks a purchase up at Keepgo before anything is repeated
 *   resumeBalance     lets waiting purchases go on after a top-up
 *
 * Rules: the key and body are saved before the first call and never change; an
 * unclear answer is never followed by a blind retry; when Keepgo's records
 * can't settle it, a person decides.
 */
export class FulfilmentEngine {
  private readonly owner = randomUUID();

  constructor(
    private readonly db: PrismaClient,
    private readonly keepgo: KeepgoClient,
    private readonly alerts: Alerts,
    private readonly now: () => number = Date.now,
  ) {}

  private in(ms: number) {
    return new Date(this.now() + ms);
  }

  // ─── Buying ───────────────────────────────────────────────────────────────

  /** Buys the oldest waiting item. Returns whether there may be more to do. */
  async submitNext(): Promise<boolean> {
    if (!this.keepgo.purchasesEnabled) return false;
    const more = await withLease(this.db, CHARGE_LEASE, this.owner, LEASE_MS, async () => {
      await this.recoverInterrupted();

      const next = await this.db.fulfilment.findFirst({
        where: this.claimable(),
        orderBy: { createdAt: "asc" },
        select: fulfilmentSelect,
      });
      if (!next) return false;

      const cost = next.orderItem.plan.costMinor;
      const balance = await this.keepgo.getBalanceMinor();
      if (balance < cost) {
        await this.awaitBalance(next, null, `The balance is $${(balance / 100).toFixed(2)}, this purchase costs $${(cost / 100).toFixed(2)}`);
        return true;
      }

      const claimed = await this.claim(next);
      if (claimed) await this.submit(claimed);
      return true;
    });
    return more ?? false;
  }

  private claimable(): Prisma.FulfilmentWhereInput {
    return {
      status: FulfilmentState.PENDING,
      nextAttemptAt: { lte: this.in(0) },
      orderItem: { order: { status: { in: BUYABLE_ORDER } } },
    };
  }

  /** A worker that died mid-purchase leaves SUBMITTING behind: nobody knows how that call ended. */
  private async recoverInterrupted() {
    await this.db.fulfilment.updateMany({
      where: { status: FulfilmentState.SUBMITTING, lastSentAt: { lt: this.in(-LEASE_MS) } },
      data: {
        status: FulfilmentState.UNKNOWN,
        uncertain: true,
        checks: 0,
        nextAttemptAt: this.in(0),
        lastErrorCode: null,
        lastError: "The worker stopped before Keepgo’s answer was saved",
      },
    });
  }

  /** Saves the exact request, then marks it as sent. Only the claim that changes the row may call Keepgo. */
  private async claim(row: FulfilmentRow): Promise<FulfilmentRow | null> {
    const request = row.endpoint && row.body ? null : buildRequest(row);
    const { count } = await this.db.fulfilment.updateMany({
      where: { ...this.claimable(), id: row.id, idempotencyKey: row.idempotencyKey },
      data: {
        ...request,
        status: FulfilmentState.SUBMITTING,
        attempts: { increment: 1 },
        firstSentAt: row.firstSentAt ?? this.in(0),
        lastSentAt: this.in(0),
      },
    });
    if (count === 0) return null;
    await this.db.orderItem.update({
      where: { id: row.orderItem.id },
      data: { status: FulfilmentStatus.PROCESSING, attempts: { increment: 1 } },
    });
    return this.db.fulfilment.findUniqueOrThrow({ where: { id: row.id }, select: fulfilmentSelect });
  }

  private async submit(row: FulfilmentRow) {
    try {
      if (row.kind === FulfilmentKind.TOP_UP) {
        const { data, requestId } = await this.keepgo.refillLine(row.iccid!, row.body, row.idempotencyKey);
        await this.finishTopUp(row, { transactionId: data.transaction_id, dataBundleId: data.data_bundle_id, requestId });
      } else if (row.endpoint === CREATE_ASYNC) {
        const { data, requestId } = await this.keepgo.createLineAsync(row.body, row.idempotencyKey);
        await this.db.fulfilment.updateMany({
          where: { id: row.id, status: { in: OPEN } },
          data: {
            status: FulfilmentState.PROCESSING,
            keepgoRequestId: data.request_id,
            lastRequestId: requestId,
            lastErrorCode: null,
            lastError: null,
            checks: 0,
            nextAttemptAt: this.in(15 * SECOND),
          },
        });
        this.log(row, "accepted, waiting for the result");
      } else {
        const { data, requestId } = await this.keepgo.createLine(row.body, row.idempotencyKey);
        const [line, ...extra] = data.sim_card;
        if (!line) throw new KeepgoError("Keepgo reported success without a line", null, 200, requestId);
        if (extra.length) {
          await this.alerts.raise(`extra:${row.id}`, "Keepgo issued more than one line", `${this.label(row)} got ${data.sim_card.length} lines.`);
        }
        await this.receiveLine(row, line, { transactionId: data.transaction_id, dataBundleId: data.data_bundle_id, requestId });
      }
    } catch (error) {
      await this.recordFailure(row, error);
    }
  }

  private async recordFailure(row: FulfilmentRow, error: unknown) {
    const update = (data: Prisma.FulfilmentUpdateManyMutationInput) =>
      this.db.fulfilment.updateMany({ where: { id: row.id, status: FulfilmentState.SUBMITTING }, data });

    if (error instanceof KeepgoDisabledError) {
      await update({ status: FulfilmentState.PENDING, nextAttemptAt: this.in(MINUTE) });
      return;
    }
    if (!(error instanceof KeepgoError)) {
      // Keepgo may well have answered "yes" and only our own saving failed. Leave the row as sent:
      // recoverInterrupted turns it into UNKNOWN, and the line is then found at Keepgo.
      console.error(`[fulfilment] ${row.id}: couldn’t save the result:`, (error as Error).message);
      return;
    }

    const details = { lastErrorCode: error.code, lastError: error.message, lastRequestId: error.requestId };
    this.log(row, `refused or unclear: ${error.code ?? error.status ?? "no answer"}`);

    if (error.isBalance) {
      if (!error.notPerformed) await update({ uncertain: true });
      return this.awaitBalance(row, error, error.message);
    }
    if (!error.notPerformed) {
      await update({ ...details, status: FulfilmentState.UNKNOWN, uncertain: true, checks: 0, nextAttemptAt: this.in(2 * MINUTE) });
      return;
    }
    if (error.isRateLimit) {
      await update({ ...details, status: FulfilmentState.PENDING, nextAttemptAt: this.in(error.retryAfterMs ?? MINUTE) });
      return;
    }
    if (error.isAccount) {
      await update({ ...details, status: FulfilmentState.PENDING, nextAttemptAt: this.in(15 * MINUTE) });
      await this.alerts.raise("account", "Keepgo refuses our account", `Purchases are waiting. Keepgo said: ${error.message} (${error.code ?? error.status}).`);
      return;
    }
    if (error.code === "async_order_required" && row.endpoint === CREATE) {
      // Certainly not carried out, so the same purchase goes to the other endpoint.
      await update({ ...details, status: FulfilmentState.PENDING, endpoint: CREATE_ASYNC, nextAttemptAt: this.in(0) });
      await this.db.bundle.updateMany({ where: { id: row.orderItem.plan.bundleId ?? -1 }, data: { isAsync: true } });
      return;
    }
    await this.review(row, details);
  }

  private async awaitBalance(row: FulfilmentRow, error: KeepgoError | null, message: string) {
    await this.db.fulfilment.updateMany({
      where: { id: row.id, status: { in: [FulfilmentState.PENDING, FulfilmentState.SUBMITTING] } },
      data: {
        status: FulfilmentState.AWAITING_BALANCE,
        lastErrorCode: error?.code ?? "insufficient_balance",
        lastError: message,
        ...(error && { lastRequestId: error.requestId }),
        nextAttemptAt: this.in(MINUTE),
      },
    });
    await this.alerts.raise("balance", "Top up the Keepgo balance", `Paid orders are waiting for it, starting with ${this.label(row)}. ${message}`);
  }

  /** Hands a purchase to a person. Its item stays "processing" for the customer until they decide. */
  private async review(row: FulfilmentRow, details: Prisma.FulfilmentUpdateManyMutationInput) {
    const { count } = await this.db.fulfilment.updateMany({
      where: { id: row.id, status: { in: OPEN, not: FulfilmentState.NEEDS_REVIEW } },
      data: { nextAttemptAt: this.in(6 * HOUR), ...details, status: FulfilmentState.NEEDS_REVIEW },
    });
    if (count === 0) return;
    this.log(row, "needs review");
    await this.alerts.raise(
      `review:${row.id}`,
      `${row.orderItem.order.orderNumber} needs a decision`,
      `${this.label(row)} couldn’t be delivered automatically. ${String(details.lastError ?? "")}`,
      7 * DAY,
    );
  }

  /** After a top-up, lets waiting purchases go on, oldest first, as far as the balance reaches. */
  async resumeBalance() {
    const waiting = await this.db.fulfilment.findMany({
      where: { status: FulfilmentState.AWAITING_BALANCE, nextAttemptAt: { lte: this.in(0) } },
      orderBy: { createdAt: "asc" },
      take: 50,
      select: { id: true, uncertain: true, lastErrorCode: true, orderItem: { select: { plan: { select: { costMinor: true } } } } },
    });
    if (waiting.length === 0) return;
    let balance = await this.keepgo.getBalanceMinor();
    for (const row of waiting) {
      balance -= row.orderItem.plan.costMinor;
      if (balance < 0) break;
      // Keepgo refusing despite enough balance (a limit, say) would repeat every minute; ease off.
      const refused = row.lastErrorCode !== "insufficient_balance";
      await this.db.fulfilment.updateMany({
        where: { id: row.id, status: FulfilmentState.AWAITING_BALANCE },
        data: row.uncertain
          ? { status: FulfilmentState.UNKNOWN, checks: 0, nextAttemptAt: this.in(0) }
          : { status: FulfilmentState.PENDING, nextAttemptAt: this.in(refused ? 10 * MINUTE : 0) },
      });
    }
    if (balance >= 0) await this.alerts.clear("balance");
  }

  // ─── Asynchronous orders ──────────────────────────────────────────────────

  async pollProcessing(limit = 10) {
    const rows = await this.db.fulfilment.findMany({
      where: {
        nextAttemptAt: { lte: this.in(0) },
        OR: [
          { status: FulfilmentState.PROCESSING },
          // Keepgo occasionally revives an order it had reported as failed.
          { status: FulfilmentState.NEEDS_REVIEW, lastErrorCode: "order_failed", keepgoRequestId: { not: null }, createdAt: { gt: this.in(-14 * DAY) } },
        ],
      },
      orderBy: { nextAttemptAt: "asc" },
      take: limit,
      select: fulfilmentSelect,
    });
    for (const row of rows) {
      const wait = row.status === FulfilmentState.NEEDS_REVIEW ? 6 * HOUR : Math.min(10 * MINUTE, 15 * SECOND * 1.5 ** row.checks);
      // Whoever moves the time on does the polling; a second worker finds nothing to move.
      const { count } = await this.db.fulfilment.updateMany({
        where: { id: row.id, status: row.status, nextAttemptAt: row.nextAttemptAt },
        data: { nextAttemptAt: this.in(wait), checks: { increment: 1 } },
      });
      if (count === 0) continue;
      try {
        await this.poll(row);
      } catch (error) {
        console.error(`[fulfilment] ${row.id}: polling failed:`, (error as Error).message);
      }
    }
  }

  private async poll(row: FulfilmentRow) {
    if (!row.keepgoRequestId) {
      // The line exists but came without its activation code.
      if (row.iccid) await this.receiveLine(row, { iccid: row.iccid, lpa_code: null, phone_number: null }, {});
      return;
    }
    const { data, requestId } = await this.keepgo.getAsyncResult(row.keepgoRequestId);
    const line = data.result?.sim_cards?.[0];
    if (data.status === "completed" && line) {
      return this.receiveLine(row, line, { transactionId: data.result?.transaction_id, requestId });
    }
    if (data.status === "failed") {
      // It may have been charged and isn't refunded by itself, so it's never ordered again automatically.
      if (row.status !== FulfilmentState.NEEDS_REVIEW) {
        await this.review(row, {
          uncertain: true,
          lastErrorCode: "order_failed",
          lastError: data.result?.reason ?? "Keepgo couldn’t complete the order",
          lastRequestId: requestId,
        });
      }
      return;
    }
    if (row.status === FulfilmentState.NEEDS_REVIEW) {
      await this.db.fulfilment.updateMany({ where: { id: row.id, status: row.status }, data: { status: FulfilmentState.PROCESSING, lastErrorCode: null, checks: 0 } });
    } else if (this.now() - (row.firstSentAt ?? row.createdAt).getTime() > MAX_PROCESSING_MS) {
      await this.review(row, { uncertain: true, lastErrorCode: "processing_too_long", lastError: "Keepgo has been processing the order for more than 8 days" });
    }
  }

  // ─── Unclear outcomes ─────────────────────────────────────────────────────

  /** Looks up purchases without a clear answer. Returns whether one was checked. */
  async resolveUnknown(): Promise<boolean> {
    const due = { status: FulfilmentState.UNKNOWN, nextAttemptAt: { lte: this.in(0) } };
    if ((await this.db.fulfilment.count({ where: due })) === 0) return false;
    // Under the same lease as buying: a line being bought right now would look like the missing one.
    const checked = await withLease(this.db, CHARGE_LEASE, this.owner, LEASE_MS, async () => {
      const row = await this.db.fulfilment.findFirst({ where: due, orderBy: { nextAttemptAt: "asc" }, select: fulfilmentSelect });
      if (!row) return false;
      const wait = Math.min(30 * MINUTE, 2 * MINUTE * 2 ** row.checks);
      await this.db.fulfilment.updateMany({
        where: { id: row.id, status: FulfilmentState.UNKNOWN },
        data: { checks: { increment: 1 }, nextAttemptAt: this.in(wait) },
      });
      await this.settleUnknown(row, await this.investigate(row));
      return true;
    });
    return checked ?? false;
  }

  private async settleUnknown(row: FulfilmentRow, evidence: Evidence) {
    this.log(row, `checked at Keepgo: ${evidence.found}${evidence.found === "unclear" ? ` (${evidence.why})` : ""}`);
    if (evidence.found === "line") return this.adopt(row, evidence.iccid);
    if (evidence.found === "refill") return this.finishTopUp(row, { dataBundleId: evidence.dataBundleId });

    const lastSent = (row.lastSentAt ?? row.createdAt).getTime();
    if (evidence.found === "unclear") {
      if (row.checks + 1 >= MAX_CHECKS) await this.review(row, { lastError: evidence.why });
      return;
    }
    if (this.now() - lastSent < SETTLE_MS) return; // Too early to say it didn't happen.

    const keyStillKnown = this.now() - (row.firstSentAt ?? row.createdAt).getTime() < KEY_LIFETIME_MS;
    if (!row.resentAt && keyStillKnown) {
      // No line, no charge, and Keepgo would recognise the key: repeat the identical request, once.
      await this.db.fulfilment.updateMany({
        where: { id: row.id, status: FulfilmentState.UNKNOWN },
        data: { status: FulfilmentState.PENDING, resentAt: this.in(0), nextAttemptAt: this.in(0) },
      });
      this.log(row, "repeating the identical request");
      return;
    }
    await this.review(row, { lastError: "Keepgo shows no line and no charge for this purchase, and repeating it didn’t help" });
  }

  /** Searches Keepgo's lines and transactions for traces of the purchase. */
  async investigate(row: FulfilmentRow): Promise<Evidence> {
    const since = (row.firstSentAt ?? row.createdAt).getTime() - CLOCK_SLACK_MS;
    const { plan } = row.orderItem;
    const expectedKb = plan.dataMb === null ? null : plan.dataMb * 1024;
    const isNew = (bundle: LineListItem["data_bundles"][number]) => {
      const at = keepgoDate(bundle.assigned_at);
      return at !== null && at.getTime() >= since && (expectedKb === null || bundle.allowed_usage_kb === expectedKb);
    };

    // Another unfinished purchase of the same thing could own whatever we find.
    const rivals = await this.db.fulfilment.count({
      where: {
        id: { not: row.id },
        kind: row.kind,
        firstSentAt: { not: null },
        OR: [
          { status: { in: [FulfilmentState.SUBMITTING, FulfilmentState.PROCESSING, FulfilmentState.UNKNOWN] } },
          { status: { in: [FulfilmentState.NEEDS_REVIEW, FulfilmentState.AWAITING_BALANCE] }, uncertain: true },
        ],
        ...(row.kind === FulfilmentKind.TOP_UP ? { iccid: row.iccid } : { orderItem: { plan: { bundleId: plan.bundleId, dataMb: plan.dataMb } } }),
      },
    });

    if (row.kind === FulfilmentKind.TOP_UP) {
      const line = await this.keepgo.getLine(row.iccid!);
      const known = await this.db.fulfilment.findMany({ where: { iccid: row.iccid, dataBundleId: { not: null } }, select: { dataBundleId: true } });
      const knownIds = new Set(known.map((other) => other.dataBundleId));
      const fresh = line.data_bundles.filter((bundle) => isNew(bundle) && !knownIds.has(bundle.id));
      if (fresh.length === 1 && rivals === 0) return { found: "refill", dataBundleId: fresh[0].id };
      if (fresh.length > 0) return { found: "unclear", why: "More than one refill on the line could be this one" };
    } else {
      const { lines, complete } = await this.readLines();
      const taken = await this.takenIccids(lines.map((line) => line.iccid));
      const sameBundle = lines.filter((line) => !taken.has(line.iccid) && line.bundle?.toLowerCase() === plan.bundle?.name.toLowerCase());
      const candidates = sameBundle.filter((line) => line.data_bundles.some(isNew));
      if (candidates.length === 1 && rivals === 0) return { found: "line", iccid: candidates[0].iccid };
      if (candidates.length > 0) return { found: "unclear", why: "More than one line at Keepgo could be this one" };
      if (sameBundle.some((line) => line.data_bundles.length === 0)) return { found: "unclear", why: "Keepgo has an unassigned line that is still being set up" };
      if (!complete) return { found: "unclear", why: "Keepgo has more lines than could be searched" };
    }

    const transactions = await this.keepgo.getTransactions();
    const ids = transactions.flatMap((transaction) => transaction.transaction_id ?? []);
    const ours = await this.db.fulfilment.findMany({ where: { transactionId: { in: ids } }, select: { transactionId: true } });
    const accounted = new Set(ours.map((other) => other.transactionId));
    const recent = transactions.filter((transaction) => (keepgoDate(transaction.created_at)?.getTime() ?? Infinity) >= since);
    if (recent.length === transactions.length && transactions.length >= 100) {
      return { found: "unclear", why: "Keepgo has more recent transactions than could be searched" };
    }
    const unexplained = recent.some(
      (transaction) => !(transaction.transaction_id && accounted.has(transaction.transaction_id)) && !/fail|declin|cancel/i.test(transaction.status ?? ""),
    );
    return unexplained ? { found: "unclear", why: "Keepgo shows a charge that belongs to no order" } : { found: "nothing" };
  }

  private async readLines() {
    const first = await this.keepgo.getLines(1);
    const lines = [...first.items];
    for (let page = 2; page <= Math.min(first.last_page, MAX_LINE_PAGES); page++) lines.push(...(await this.keepgo.getLines(page)).items);
    return { lines, complete: first.last_page <= MAX_LINE_PAGES };
  }

  /** ICCIDs that already belong to an order. */
  private async takenIccids(iccids: string[]) {
    const [esims, fulfilments] = await Promise.all([
      this.db.esim.findMany({ where: { iccid: { in: iccids } }, select: { iccid: true } }),
      this.db.fulfilment.findMany({ where: { kind: FulfilmentKind.NEW_ESIM, iccid: { in: iccids } }, select: { iccid: true } }),
    ]);
    return new Set([...esims, ...fulfilments].map((row) => row.iccid));
  }

  /** Gives an existing Keepgo line to this purchase, after checking it's the right product. */
  async adopt(row: FulfilmentRow, iccid: string) {
    const line = await this.keepgo.getLine(iccid);
    if (line.bundle_id !== null && line.bundle_id !== row.orderItem.plan.bundleId) {
      await this.review(row, { lastError: `Line ${maskIccid(iccid)} belongs to another bundle` });
      return false;
    }
    return this.receiveLine(row, line, {});
  }

  // ─── Delivery ─────────────────────────────────────────────────────────────

  /** Saves the eSIM and completes the item. Without an activation code yet, keeps the ICCID and asks again. */
  private async receiveLine(row: FulfilmentRow, line: NewLine, delivered: Delivered): Promise<boolean> {
    const full = line.lpa_code ? line : await this.keepgo.getLine(line.iccid).catch(() => line);
    const lpaString = full.lpa_code;
    const ids = {
      iccid: line.iccid,
      ...(delivered.transactionId && { transactionId: delivered.transactionId }),
      ...(delivered.dataBundleId != null && { dataBundleId: delivered.dataBundleId }),
      ...(delivered.requestId && { lastRequestId: delivered.requestId }),
    };
    if (!lpaString) {
      await this.db.fulfilment.updateMany({
        where: { id: row.id, status: { in: OPEN } },
        data: { ...ids, status: FulfilmentState.PROCESSING, nextAttemptAt: this.in(30 * SECOND) },
      });
      return false;
    }

    try {
      return await this.db.$transaction(async (tx) => {
        const { count } = await tx.fulfilment.updateMany({ where: { id: row.id, status: { in: OPEN } }, data: { ...ids, ...this.done() } });
        if (count === 0) return false;
        const { plan, order } = row.orderItem;
        await tx.esim.create({
          data: {
            orderItemId: row.orderItem.id,
            // Read again: a guest order may have joined an account meanwhile.
            userId: (await tx.order.findUnique({ where: { id: row.orderItem.orderId }, select: { userId: true } }))?.userId ?? order.userId,
            providerId: plan.providerId,
            iccid: line.iccid,
            lpaString,
            phoneNumber: full.phone_number,
            status: EsimStatus.READY,
            dataTotalMb: plan.dataMb,
            blockTier: plan.bundle?.blockTier,
          },
        });
        await tx.orderItem.update({ where: { id: row.orderItem.id }, data: { status: FulfilmentStatus.FULFILLED } });
        await settleOrder(tx, row.orderItem.orderId);
        this.log(row, `delivered line ${maskIccid(line.iccid)}`);
        return true;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      await this.review(row, { lastErrorCode: "duplicate_line", lastError: `Line ${maskIccid(line.iccid)} already belongs to another order` });
      return false;
    }
  }

  private async finishTopUp(row: FulfilmentRow, delivered: Delivered) {
    const { plan, targetEsimId, id, orderId } = row.orderItem;
    await this.db.$transaction(async (tx) => {
      const { count } = await tx.fulfilment.updateMany({
        where: { id: row.id, status: { in: OPEN } },
        data: {
          ...this.done(),
          ...(delivered.transactionId && { transactionId: delivered.transactionId }),
          ...(delivered.dataBundleId != null && { dataBundleId: delivered.dataBundleId }),
          ...(delivered.requestId && { lastRequestId: delivered.requestId }),
        },
      });
      if (count === 0) return;
      const esim = await tx.esim.findUniqueOrThrow({ where: { id: targetEsimId! }, select: { dataTotalMb: true, status: true } });
      await tx.esim.update({
        where: { id: targetEsimId! },
        data: {
          dataTotalMb: plan.dataMb === null || esim.dataTotalMb === null ? null : { increment: plan.dataMb },
          // Used up or run out before; there is data on it again. The next sync brings the exact state.
          ...((esim.status === EsimStatus.DEPLETED || esim.status === EsimStatus.EXPIRED) && { status: EsimStatus.ACTIVE }),
          nextSyncAt: this.in(0),
        },
      });
      await tx.orderItem.update({ where: { id }, data: { status: FulfilmentStatus.FULFILLED } });
      await settleOrder(tx, orderId);
      this.log(row, `refilled line ${maskIccid(row.iccid ?? "")}`);
    });
  }

  private done() {
    return {
      status: FulfilmentState.FULFILLED,
      fulfilledAt: this.in(0),
      emailNextAt: this.in(0),
      lastErrorCode: null,
      lastError: null,
      uncertain: false,
    };
  }

  get(id: string) {
    return this.db.fulfilment.findUnique({ where: { id }, select: fulfilmentSelect });
  }

  private label(row: FulfilmentRow) {
    return `${row.orderItem.order.orderNumber} (${planLabel(row.orderItem.plan)})`;
  }

  private log(row: FulfilmentRow, message: string) {
    console.info(`[fulfilment] ${row.orderItem.order.orderNumber} ${row.id}: ${message}`);
  }
}

/** The request for one eSIM or one refill, exactly as it will be sent and repeated. */
export function buildRequest(row: Pick<FulfilmentRow, "kind" | "iccid" | "orderItem">) {
  const { plan } = row.orderItem;
  const calls = {
    ...(plan.voiceMinutes !== null && { voice_minutes: plan.voiceMinutes }),
    ...(plan.smsCount !== null && { sms_count: plan.smsCount }),
  };
  if (row.kind === FulfilmentKind.TOP_UP) {
    return {
      endpoint: "/line/{iccid}/refill",
      body: { amount_mb: plan.supplierMb, ...(plan.validityDays !== null && { amount_days: plan.validityDays }), ...calls },
    };
  }
  return {
    endpoint: plan.bundle?.isAsync ? CREATE_ASYNC : CREATE,
    body: {
      bundle_id: plan.bundleId,
      // Unlimited bundles are chosen by days alone.
      ...(plan.supplierMb !== null && plan.supplierMb > 0 && { refill_mb: plan.supplierMb }),
      ...(plan.validityDays !== null && { refill_days: plan.validityDays }),
      count: 1,
      ...calls,
    },
  };
}
