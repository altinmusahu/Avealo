import { ConflictError, ForbiddenError, NotFoundError } from "@/server/core/errors";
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

  /**
   * Links signed-out purchases made with the account's email. Only for a verified
   * address: an unverified account could belong to someone else typing that email.
   */
  claimGuestOrders(user: { id: string; email: string; emailVerified: boolean }) {
    return user.emailVerified ? this.users.claimGuestOrders(user.id, user.email) : Promise.resolve(0);
  }

  updateProfile(userId: string, { nameParts, ...input }: UpdateProfileInput): Promise<PublicUser> {
    if (nameParts) {
      const name = [nameParts.firstName, nameParts.lastName].filter(Boolean).join(" ") || null;
      return this.users.update(userId, { ...input, ...nameParts, name });
    }
    // Full-name clients can still replace or clear the name in one write.
    return this.users.update(userId, input.name === undefined ? input : { ...input, firstName: null, lastName: null });
  }

  async replaceProfilePhoto(userId: string, previous: string | null, image: string | null) {
    if (!await this.users.replaceImage(userId, previous, image)) {
      throw new ConflictError("Your profile photo changed. Refresh the page and try again.");
    }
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
