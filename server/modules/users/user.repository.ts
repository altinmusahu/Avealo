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
}
