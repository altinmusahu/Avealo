import "server-only";
import { db } from "@/lib/db";
import { AuthRepository } from "./modules/auth/auth.repository";
import { AuthService } from "./modules/auth/auth.service";
import { UserRepository } from "./modules/users/user.repository";
import { UserService } from "./modules/users/user.service";

/**
 * Composition root: the one place repositories and services are wired
 * together. Routes import services from here; nothing else calls `new`.
 */
const userRepository = new UserRepository(db);
const authRepository = new AuthRepository(db);

export const userService = new UserService(userRepository);
export const authService = new AuthService(authRepository, userRepository);
