import type { Db } from "@route66/db";
import { createCatalogueRepository } from "./catalogue.ts";
import { createCouponRepository } from "./coupons.ts";
import { createDeviceTokenRepository } from "./device-tokens.ts";
import { createEsimRepository } from "./esims.ts";
import { createOrderRepository } from "./orders.ts";
import { createPaymentRepository } from "./payments.ts";
import { createSystemRepository } from "./system.ts";
import { createUserRepository } from "./users.ts";
import { createWebhookEventRepository } from "./webhook-events.ts";

export function createRepositories(db: Db) {
  return {
    catalogue: createCatalogueRepository(db),
    coupons: createCouponRepository(db),
    deviceTokens: createDeviceTokenRepository(db),
    esims: createEsimRepository(db),
    orders: createOrderRepository(db),
    payments: createPaymentRepository(db),
    system: createSystemRepository(db),
    users: createUserRepository(db),
    webhookEvents: createWebhookEventRepository(db),
  };
}

export type Repositories = ReturnType<typeof createRepositories>;

export type { Page } from "./pagination.ts";
export type { PlanWithPrices } from "./catalogue.ts";
export type { OrderDetail, OrderItemForFulfilment } from "./orders.ts";
export type { EsimDetail } from "./esims.ts";
