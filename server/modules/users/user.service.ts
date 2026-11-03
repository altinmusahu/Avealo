import { ForbiddenError, NotFoundError } from "@/server/core/errors";
import type { Paginated } from "@/server/core/pagination";
import type { UserRepository } from "./user.repository";
import type {
  ListUsersQuery,
  PublicUser,
  UpdateProfileInput,
  UpdateUserInput,
} from "./user.types";

export class UserService {
  constructor(private readonly users: UserRepository) {}

  async getById(id: string): Promise<PublicUser> {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundError("User");
    return user;
  }

  updateProfile(userId: string, input: UpdateProfileInput): Promise<PublicUser> {
    return this.users.update(userId, input);
  }

  async list(query: ListUsersQuery): Promise<Paginated<PublicUser>> {
    const { items, total } = await this.users.list(query);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async update(actorId: string, id: string, input: UpdateUserInput): Promise<PublicUser> {
    // Stops an admin from locking themselves (and possibly everyone) out.
    if (actorId === id) throw new ForbiddenError("You cannot change your own role");
    await this.getById(id);
    return this.users.update(id, input);
  }
}
