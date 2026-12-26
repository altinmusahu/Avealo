import "server-only";
import { Prisma } from "@/lib/generated/prisma/client";
import { FulfilmentState, OrderStatus, PaymentStatus } from "@/lib/generated/prisma/enums";

export const ADMIN_PAGE_SIZE = 20;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** What every plan label needs ("Italy · Explorer 5 GB"). */
export const planSummarySelect = {
  id: true,
  slug: true,
  destinationName: true,
  tier: true,
  coverage: true,
  dataMb: true,
  validityDays: true,
  countries: {
    take: 2,
    select: { country: { select: { name: true, isoCode: true, region: { select: { name: true } } } } },
  },
} satisfies Prisma.PlanSelect;

/** Orders that took money (or were comped by an admin): counted as sales. */
export const paidOrderWhere: Prisma.OrderWhereInput = {
  OR: [
    { payments: { some: { status: PaymentStatus.SUCCEEDED } } },
    { source: "ADMIN", status: { notIn: [OrderStatus.PENDING, OrderStatus.CANCELLED] } },
  ],
};

/** Orders an operator should look at: failed, partially delivered, or stuck on 3-D Secure. */
export const attentionOrderWhere: Prisma.OrderWhereInput = {
  OR: [
    { status: OrderStatus.FAILED },
    { status: OrderStatus.PARTIALLY_FULFILLED },
    { status: OrderStatus.PENDING, payments: { some: { status: PaymentStatus.REQUIRES_ACTION } } },
  ],
};

/** Purchases that wait for a person: for a decision, or for a balance top-up. */
export const stuckFulfilmentWhere: Prisma.FulfilmentWhereInput = {
  status: { in: [FulfilmentState.NEEDS_REVIEW, FulfilmentState.UNKNOWN, FulfilmentState.AWAITING_BALANCE] },
};

/** True for a unique-constraint violation (duplicate code, slug, …). */
export function isUniqueViolation(err: unknown) {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

/** Case-insensitive "contains" for search boxes. */
export function contains(value: string) {
  return { contains: value, mode: Prisma.QueryMode.insensitive };
}

export function pageArgs(page: number, pageSize = ADMIN_PAGE_SIZE) {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

/** One CSV line; quotes every field and neutralises spreadsheet formulas. */
export function csvRow(values: (string | number | null | undefined)[]) {
  return values
    .map((value) => {
      let text = value === null || value === undefined ? "" : String(value);
      if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    })
    .join(",");
}

export function csvResponse(filename: string, lines: string[]) {
  return new Response(`${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
