import type { DbClient } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { toSkipTake } from "@/server/core/pagination";
import type { ListUsersQuery, PublicUser, UserChanges } from "./user.types";

export const publicUserSelect = {
  id: true,
  email: true,
  emailVerified: true,
  name: true,
  firstName: true,
  lastName: true,
  phoneNumber: true,
  image: true,
  role: true,
  locale: true,
  preferredCurrency: true,
  createdAt: true,
} satisfies Record<keyof PublicUser, true>;

export class UserRepository {
  constructor(private readonly db: DbClient) {}

  findById(id: string) {
    return this.db.user.findUnique({ where: { id }, select: publicUserSelect });
  }

  findByEmail(email: string) {
    return this.db.user.findUnique({ where: { email }, select: publicUserSelect });
  }

  async list({ search, role, ...page }: ListUsersQuery) {
    const where: Prisma.UserWhereInput = {
      role,
      ...(search && {
        OR: [
          { email: { contains: search, mode: "insensitive" } },
          { name: { contains: search, mode: "insensitive" } },
        ],
      }),
    };
    const [items, total] = await Promise.all([
      this.db.user.findMany({
        where,
        select: publicUserSelect,
        orderBy: { createdAt: "desc" },
        ...toSkipTake(page),
      }),
      this.db.user.count({ where }),
    ]);
    return { items, total };
  }

  update(id: string, data: UserChanges) {
    return this.db.user.update({ where: { id }, data, select: publicUserSelect });
  }

  async replaceImage(id: string, previous: string | null, image: string | null) {
    const { count } = await this.db.user.updateMany({ where: { id, image: previous }, data: { image } });
    return count === 1;
  }

  /**
   * Guest orders bought with this email (and their eSIMs) join the account.
   * Call only once the user has proven they own the address.
   */
  async claimGuestOrders(userId: string, email: string) {
    // Emails typed at checkout may differ in case from the account's.
    const sameEmail = { equals: email, mode: "insensitive" } as const;
    const [orders] = await this.db.$transaction([
      this.db.order.updateMany({ where: { userId: null, email: sameEmail }, data: { userId } }),
      this.db.esim.updateMany({ where: { userId: null, orderItem: { order: { email: sameEmail } } }, data: { userId } }),
    ]);
    return orders.count;
  }

  /** Moves the account to a verified new address; the password sign-in's account id follows it. */
  async changeEmail(id: string, email: string) {
    const [user] = await this.db.$transaction([
      this.db.user.update({ where: { id }, data: { email, emailVerified: true }, select: publicUserSelect }),
      this.db.account.updateMany({ where: { userId: id, providerId: "credential" }, data: { accountId: email } }),
    ]);
    return user;
  }
}
