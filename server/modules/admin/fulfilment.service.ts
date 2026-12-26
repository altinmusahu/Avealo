import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "@/lib/generated/prisma/client";
import { FulfilmentKind, FulfilmentState, FulfilmentStatus } from "@/lib/generated/prisma/enums";
import { ConflictError, NotFoundError, ValidationError } from "@/server/core/errors";
import { getSettings } from "@/server/modules/catalogue/settings";
import type { FulfilmentEngine } from "@/server/modules/fulfilment/engine";
import { BALANCE_JOB, CATALOGUE_JOB, HEARTBEAT, RECONCILE_JOB, type BalanceValue } from "@/server/modules/fulfilment/jobs";
import { settleOrder } from "@/server/modules/fulfilment/queue";
import type { Reconciliation } from "@/server/modules/fulfilment/reconcile";
import type { KeepgoClient } from "@/server/modules/keepgo/client";
import type { FulfilmentsQuery } from "./admin.schema";
import { ADMIN_PAGE_SIZE, contains, pageArgs, planSummarySelect, stuckFulfilmentWhere } from "./admin.shared";

const rowSelect = {
  id: true,
  kind: true,
  status: true,
  iccid: true,
  attempts: true,
  uncertain: true,
  lastErrorCode: true,
  lastError: true,
  expectedCostMinor: true,
  createdAt: true,
  orderItem: {
    select: { plan: { select: planSummarySelect }, order: { select: { id: true, orderNumber: true, email: true, status: true } } },
  },
} satisfies Prisma.FulfilmentSelect;

const detailSelect = {
  ...rowSelect,
  idempotencyKey: true,
  endpoint: true,
  body: true,
  keepgoRequestId: true,
  lastRequestId: true,
  transactionId: true,
  firstSentAt: true,
  lastSentAt: true,
  resentAt: true,
  nextAttemptAt: true,
  fulfilledAt: true,
  emailSentAt: true,
  emailAttempts: true,
} satisfies Prisma.FulfilmentSelect;
type Detail = Prisma.FulfilmentGetPayload<{ select: typeof detailSelect }>;

/** Which decisions make sense, given what's known about the purchase. */
function actionsFor(row: Detail) {
  const { status } = row;
  const review = status === FulfilmentState.NEEDS_REVIEW;
  // A top-up always has the ICCID it's for; a new eSIM has one only once Keepgo issued it.
  const nothingIssued = row.keepgoRequestId === null && (row.kind === FulfilmentKind.TOP_UP || row.iccid === null);
  return {
    /** Look at Keepgo again; buys nothing by itself. */
    recheck:
      status === FulfilmentState.UNKNOWN ||
      status === FulfilmentState.PROCESSING ||
      (review && (row.uncertain || row.keepgoRequestId !== null)),
    /**
     * The same request with the same key, only when Keepgo certainly refused it
     * before. The key alone isn't enough: a call that failed halfway would be
     * carried out again, so those go through "recheck".
     */
    retry:
      !row.uncertain && nothingIssued && (review || status === FulfilmentState.FAILED || status === FulfilmentState.AWAITING_BALANCE),
    /** A brand-new purchase. The previous one may have been charged. */
    orderAgain: review || status === FulfilmentState.FAILED,
    attach: row.kind === FulfilmentKind.NEW_ESIM && (review || status === FulfilmentState.UNKNOWN),
    /** Gives up on delivering, so the customer can be refunded. */
    fail:
      review || status === FulfilmentState.PENDING || status === FulfilmentState.AWAITING_BALANCE || status === FulfilmentState.UNKNOWN,
  };
}

export type FulfilmentAction = { action: "recheck" | "retry" | "fail" | "order-again" } | { action: "attach"; iccid: string };

export class AdminFulfilmentService {
  constructor(
    private readonly db: PrismaClient,
    private readonly keepgo: KeepgoClient,
    private readonly engine: FulfilmentEngine,
  ) {}

  async list({ q, status, page }: FulfilmentsQuery) {
    const search = q?.trim();
    const base: Prisma.FulfilmentWhereInput = search
      ? {
          OR: [
            { orderItem: { order: { orderNumber: contains(search) } } },
            { orderItem: { order: { email: contains(search) } } },
            { iccid: { contains: search.replace(/\s+/g, "") } },
            { keepgoRequestId: contains(search) },
            { lastRequestId: contains(search) },
            { transactionId: contains(search) },
          ],
        }
      : {};
    const where: Prisma.FulfilmentWhereInput = {
      AND: [base, status === "ATTENTION" ? stuckFulfilmentWhere : status ? { status } : {}],
    };
    const [rows, total, groups, attention] = await Promise.all([
      this.db.fulfilment.findMany({ where, orderBy: { createdAt: "desc" }, ...pageArgs(page), select: rowSelect }),
      this.db.fulfilment.count({ where }),
      this.db.fulfilment.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
      this.db.fulfilment.count({ where: { AND: [base, stuckFulfilmentWhere] } }),
    ]);
    const counts: Record<string, number> = { ATTENTION: attention, ALL: 0 };
    for (const group of groups) {
      counts[group.status] = group._count._all;
      counts.ALL += group._count._all;
    }
    return { rows, total, page, pageSize: ADMIN_PAGE_SIZE, counts };
  }

  async get(id: string) {
    const row = await this.db.fulfilment.findUnique({ where: { id }, select: detailSelect });
    if (!row) return null;
    const log = await this.db.auditLog.findMany({
      where: { targetType: "fulfilment", targetId: id },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, adminEmail: true, action: true, createdAt: true },
    });
    return { ...row, can: actionsFor(row), log };
  }

  /** Balance, worker and catalogue at a glance. */
  async health() {
    const [rows, settings, waiting] = await Promise.all([
      this.db.workerState.findMany({ where: { key: { in: [HEARTBEAT, BALANCE_JOB, CATALOGUE_JOB, RECONCILE_JOB] } } }),
      getSettings(this.db),
      this.db.fulfilment.aggregate({
        where: { status: { in: [FulfilmentState.PENDING, FulfilmentState.AWAITING_BALANCE] } },
        _sum: { expectedCostMinor: true },
      }),
    ]);
    const byKey = new Map(rows.map((row) => [row.key, row]));
    const heartbeat = byKey.get(HEARTBEAT)?.lastRunAt ?? null;
    const balance = byKey.get(BALANCE_JOB);
    const balanceMinor = (balance?.value as BalanceValue | null | undefined)?.balanceMinor ?? null;
    return {
      configured: this.keepgo.configured,
      purchasesEnabled: this.keepgo.purchasesEnabled,
      workerAlive: heartbeat !== null && Date.now() - heartbeat.getTime() < 5 * 60 * 1000,
      heartbeat,
      balanceMinor,
      balanceAt: balance?.lastRunAt ?? null,
      balanceLow: balanceMinor !== null && balanceMinor < settings.lowBalanceMinor,
      waitingCostMinor: waiting._sum.expectedCostMinor ?? 0,
      catalogueSyncedAt: byKey.get(CATALOGUE_JOB)?.lastRunAt ?? null,
      reconciliation: (byKey.get(RECONCILE_JOB)?.value ?? null) as Reconciliation | null,
    };
  }

  async act(id: string, input: FulfilmentAction) {
    const row = await this.db.fulfilment.findUnique({ where: { id }, select: detailSelect });
    if (!row) throw new NotFoundError("Fulfilment");
    const can = actionsFor(row);
    const allowed = { recheck: can.recheck, retry: can.retry, "order-again": can.orderAgain, attach: can.attach, fail: can.fail };
    if (!allowed[input.action]) throw new ConflictError("That isn’t possible for this purchase any more. Reload the page.");

    const now = new Date();
    switch (input.action) {
      case "recheck":
        await this.move(row, {
          status: row.keepgoRequestId || (row.iccid && row.kind === FulfilmentKind.NEW_ESIM) ? FulfilmentState.PROCESSING : FulfilmentState.UNKNOWN,
          checks: 0,
          nextAttemptAt: now,
        });
        return { queued: true };
      case "retry":
        await this.requeue(row, {});
        return { queued: true };
      case "order-again":
        await this.requeue(row, {
          idempotencyKey: randomUUID(),
          endpoint: null,
          body: Prisma.DbNull,
          keepgoRequestId: null,
          firstSentAt: null,
          lastSentAt: null,
          resentAt: null,
          transactionId: null,
          dataBundleId: null,
          uncertain: false,
          ...(row.kind === FulfilmentKind.NEW_ESIM && { iccid: null }),
        });
        return { queued: true };
      case "fail":
        await this.db.$transaction(async (tx) => {
          await this.move(row, { status: FulfilmentState.FAILED }, tx);
          const item = await tx.orderItem.update({
            where: { id: await this.itemId(tx, id) },
            data: { status: FulfilmentStatus.FAILED },
            select: { orderId: true },
          });
          await settleOrder(tx, item.orderId);
        });
        return { failed: true };
      case "attach":
        return this.attach(id, input.iccid.replace(/\s+/g, ""));
    }
  }

  private async attach(id: string, iccid: string) {
    if (await this.db.esim.findUnique({ where: { iccid }, select: { id: true } })) {
      throw new ValidationError("Invalid request", { fieldErrors: { iccid: ["This eSIM already belongs to an order"] } });
    }
    const row = await this.engine.get(id);
    if (!row) throw new NotFoundError("Fulfilment");
    // Reads the line from Keepgo and checks it's the right bundle.
    if (!(await this.engine.adopt(row, iccid))) {
      throw new ConflictError("Keepgo’s line doesn’t match this order, or has no activation code yet");
    }
    return { attached: true };
  }

  /** Back into the buying queue. The worker does the rest, so nothing is bought from the admin's browser request. */
  private async requeue(row: Detail, data: Prisma.FulfilmentUpdateManyMutationInput) {
    await this.db.$transaction(async (tx) => {
      await this.move(row, { ...data, status: FulfilmentState.PENDING, checks: 0, nextAttemptAt: new Date() }, tx);
      const item = await tx.orderItem.update({
        where: { id: await this.itemId(tx, row.id) },
        data: { status: FulfilmentStatus.PROCESSING },
        select: { orderId: true },
      });
      await settleOrder(tx, item.orderId);
    });
  }

  /** Changes the row only if it's still in the state the admin saw. */
  private async move(row: Detail, data: Prisma.FulfilmentUpdateManyMutationInput, tx: Prisma.TransactionClient = this.db) {
    const { count } = await tx.fulfilment.updateMany({ where: { id: row.id, status: row.status, idempotencyKey: row.idempotencyKey }, data });
    if (count === 0) throw new ConflictError("This purchase has just changed. Reload the page.");
  }

  private async itemId(tx: Prisma.TransactionClient, id: string) {
    return (await tx.fulfilment.findUniqueOrThrow({ where: { id }, select: { orderItemId: true } })).orderItemId;
  }
}
