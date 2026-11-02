import type { Db } from "@route66/db";
import type { PaginationQuery, RegisterDeviceBody, UpdateMeBody } from "@route66/shared";
import { AppError } from "../errors.ts";
import type { Logger } from "../logger.ts";
import type { Repositories } from "../repositories/index.ts";
import { toDevice, toEsim, toEsimDetail, toMe, toOrder } from "./mappers.ts";

export function createUserService({
  db,
  repos,
  logger,
}: {
  db: Db;
  repos: Repositories;
  logger: Logger;
}) {
  return {
    async getMe(userId: string) {
      const user = await repos.users.findById(userId);
      if (!user) throw AppError.notFound("User");
      return toMe(user);
    },

    async updateMe(userId: string, body: UpdateMeBody) {
      return toMe(await repos.users.updateProfile(userId, body));
    },

    /**
     * Gives a user the orders and eSIMs they bought as a guest with the same email.
     * Only for verified emails — otherwise anyone could sign up as someone else and
     * see their eSIM activation codes. Idempotent and cheap, so it runs on every sign-in.
     */
    async linkGuestPurchases(userId: string) {
      const user = await repos.users.findById(userId);
      if (!user?.emailVerified) return { orders: 0, esims: 0 };

      const result = await db.$transaction(async (tx) => {
        const orderIds = await repos.orders.attachGuestOrders(user.id, user.email, tx);
        const esims = await repos.esims.attachToUser(user.id, orderIds, tx);
        return { orders: orderIds.length, esims };
      });
      if (result.orders > 0) logger.info({ userId, ...result }, "linked guest purchases");
      return result;
    },

    // ── Orders & eSIMs (read side of the account area) ─────────────────────

    async listOrders(userId: string, page: PaginationQuery) {
      const result = await repos.orders.listForUser(userId, page);
      return { items: result.items.map(toOrder), meta: result.meta };
    },

    async getOrder(userId: string, orderId: string) {
      const order = await repos.orders.findByIdForUser(orderId, userId);
      if (!order) throw AppError.notFound("Order");
      return toOrder(order);
    },

    async listEsims(userId: string, page: PaginationQuery) {
      const result = await repos.esims.listForUser(userId, page);
      return { items: result.items.map(toEsim), meta: result.meta };
    },

    async getEsim(userId: string, esimId: string) {
      const esim = await repos.esims.findByIdForUser(esimId, userId);
      if (!esim) throw AppError.notFound("eSIM");
      return toEsimDetail(esim);
    },

    // ── Push devices ───────────────────────────────────────────────────────

    async registerDevice(userId: string, body: RegisterDeviceBody) {
      return toDevice(await repos.deviceTokens.upsert({ userId, ...body }));
    },

    async removeDevice(userId: string, token: string) {
      const removed = await repos.deviceTokens.deleteForUser(userId, token);
      if (removed === 0) throw AppError.notFound("Device");
    },
  };
}

export type UserService = ReturnType<typeof createUserService>;
