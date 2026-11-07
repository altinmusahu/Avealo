import "server-only";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { type Currency, PaymentStatus, RefundStatus, UserRole } from "@/lib/generated/prisma/enums";
import { ConflictError, ForbiddenError, NotFoundError } from "@/server/core/errors";
import type { AuthService } from "@/server/modules/auth/auth.service";
import { ADMIN_PAGE_SIZE, contains, csvRow, pageArgs } from "./admin.shared";
import type { CustomersQuery } from "./admin.schema";

const customerSelect = {
  id: true,
  email: true,
  emailVerified: true,
  name: true,
  role: true,
  locale: true,
  preferredCurrency: true,
  stripeCustomerId: true,
  createdAt: true,
  accounts: { select: { providerId: true } },
  _count: { select: { orders: true, esims: true } },
} satisfies Prisma.UserSelect;

export type Ltv = { currency: Currency; amountMinor: number; otherCurrencies: number } | null;

export class AdminCustomersService {
  constructor(
    private readonly db: PrismaClient,
    private readonly auth: AuthService,
  ) {}

  private where({ q, role, email }: CustomersQuery): Prisma.UserWhereInput {
    const search = q?.trim();
    return {
      role,
      ...(email && { emailVerified: email === "verified" }),
      ...(search && {
        OR: [
          { email: contains(search) },
          { name: contains(search) },
          { stripeCustomerId: contains(search) },
        ],
      }),
    };
  }

  async list(query: CustomersQuery) {
    const where = this.where(query);
    const [rows, total] = await Promise.all([
      this.db.user.findMany({
        where,
        select: customerSelect,
        orderBy: { createdAt: "desc" },
        ...pageArgs(query.page),
      }),
      this.db.user.count({ where }),
    ]);
    const ltv = await this.lifetimeValues(rows);
    return {
      rows: rows.map((row) => ({ ...row, ltv: ltv.get(row.id) ?? null })),
      total,
      page: query.page,
      pageSize: ADMIN_PAGE_SIZE,
    };
  }

  async get(id: string) {
    const user = await this.db.user.findUnique({ where: { id }, select: customerSelect });
    if (!user) return null;
    const [ltv, activeSessions, devices] = await Promise.all([
      this.lifetimeValues([user]),
      this.db.session.count({ where: { userId: id, expiresAt: { gt: new Date() } } }),
      this.db.deviceToken.count({ where: { userId: id } }),
    ]);
    return { ...user, ltv: ltv.get(id) ?? null, activeSessions, devices };
  }

  /**
   * Successful payments minus successful refunds, per currency; shown in the
   * customer's preferred currency when they've spent in it, else their largest.
   */
  private async lifetimeValues(users: { id: string; preferredCurrency: Currency }[]) {
    const result = new Map<string, Ltv>();
    if (users.length === 0) return result;
    const ids = users.map((user) => user.id);

    const [payments, refunds] = await Promise.all([
      this.db.payment.findMany({
        where: { status: PaymentStatus.SUCCEEDED, order: { userId: { in: ids } } },
        select: { amountMinor: true, order: { select: { userId: true, currency: true } } },
      }),
      this.db.refund.findMany({
        where: { status: RefundStatus.SUCCEEDED, payment: { order: { userId: { in: ids } } } },
        select: { amountMinor: true, payment: { select: { order: { select: { userId: true, currency: true } } } } },
      }),
    ]);

    const totals = new Map<string, Map<Currency, number>>();
    const add = (userId: string | null, currency: Currency, amount: number) => {
      if (!userId) return;
      const perCurrency = totals.get(userId) ?? new Map<Currency, number>();
      perCurrency.set(currency, (perCurrency.get(currency) ?? 0) + amount);
      totals.set(userId, perCurrency);
    };
    for (const p of payments) add(p.order.userId, p.order.currency, p.amountMinor);
    for (const r of refunds) add(r.payment.order.userId, r.payment.order.currency, -r.amountMinor);

    for (const user of users) {
      const perCurrency = totals.get(user.id);
      if (!perCurrency || perCurrency.size === 0) continue;
      const preferred = perCurrency.get(user.preferredCurrency);
      const [currency, amountMinor] =
        preferred !== undefined
          ? [user.preferredCurrency, preferred]
          : [...perCurrency.entries()].sort((a, b) => b[1] - a[1])[0];
      result.set(user.id, { currency, amountMinor, otherCurrencies: perCurrency.size - 1 });
    }
    return result;
  }

  async exportCsv(query: CustomersQuery) {
    const rows = await this.db.user.findMany({
      where: this.where(query),
      select: customerSelect,
      orderBy: { createdAt: "desc" },
      take: 10_000,
    });
    return [
      csvRow(["Name", "Email", "Verified", "Role", "Sign-in", "Currency", "Orders", "eSIMs", "Stripe customer", "Joined (UTC)"]),
      ...rows.map((row) =>
        csvRow([
          row.name,
          row.email,
          row.emailVerified ? "yes" : "no",
          row.role,
          row.accounts.map((a) => a.providerId).join(" "),
          row.preferredCurrency,
          row._count.orders,
          row._count.esims,
          row.stripeCustomerId,
          row.createdAt.toISOString(),
        ]),
      ),
    ];
  }

  // ─── Writes ─────────────────────────────────────────────────────────────

  private async requireOther(actorId: string, id: string) {
    if (actorId === id) throw new ForbiddenError("You can’t do this to your own account");
    const user = await this.db.user.findUnique({ where: { id }, select: { id: true, role: true } });
    if (!user) throw new NotFoundError("Customer");
    return user;
  }

  /** Promote or demote; the user is signed out everywhere so the new role applies at once. */
  async setRole(actorId: string, id: string, role: UserRole) {
    const user = await this.requireOther(actorId, id);
    if (user.role === role) return { role };
    if (user.role === UserRole.ADMIN && role !== UserRole.ADMIN) await this.assertNotLastAdmin();
    await this.db.user.update({ where: { id }, data: { role } });
    await this.auth.revokeAllSessions(id);
    return { role };
  }

  async revokeSessions(actorId: string, id: string) {
    await this.requireOther(actorId, id);
    return { revoked: await this.auth.revokeAllSessions(id) };
  }

  /**
   * Deletes the account. Orders and eSIMs are kept for bookkeeping — the
   * schema detaches them (userId → null); sessions, logins and devices go.
   */
  async remove(actorId: string, id: string) {
    const user = await this.requireOther(actorId, id);
    if (user.role === UserRole.ADMIN) await this.assertNotLastAdmin();
    await this.db.user.delete({ where: { id } });
    return { deleted: true };
  }

  private async assertNotLastAdmin() {
    const admins = await this.db.user.count({ where: { role: UserRole.ADMIN } });
    if (admins <= 1) throw new ConflictError("There must always be at least one admin");
  }
}
