import { describe, expect, it } from "vitest";
import * as db from "@route66/db";
import * as shared from "@route66/shared";

// @route66/shared re-declares the Prisma enums so mobile can use them without Prisma.
describe("shared enums mirror Prisma", () => {
  const pairs: [string, readonly string[], Record<string, string>][] = [
    ["Currency", shared.CURRENCIES, db.Currency],
    ["PlanTier", shared.PLAN_TIERS, db.PlanTier],
    ["PlanCoverage", shared.PLAN_COVERAGES, db.PlanCoverage],
    ["UserRole", shared.USER_ROLES, db.UserRole],
    ["DevicePlatform", shared.DEVICE_PLATFORMS, db.DevicePlatform],
    ["OrderStatus", shared.ORDER_STATUSES, db.OrderStatus],
    ["OrderSource", shared.ORDER_SOURCES, db.OrderSource],
    ["OrderItemType", shared.ORDER_ITEM_TYPES, db.OrderItemType],
    ["FulfilmentStatus", shared.FULFILMENT_STATUSES, db.FulfilmentStatus],
    ["PaymentStatus", shared.PAYMENT_STATUSES, db.PaymentStatus],
    ["EsimStatus", shared.ESIM_STATUSES, db.EsimStatus],
  ];

  it.each(pairs)("%s", (_name, mirror, prismaEnum) => {
    expect([...mirror].sort()).toEqual(Object.values(prismaEnum).sort());
  });
});
