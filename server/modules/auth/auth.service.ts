import { ConflictError, UnauthorizedError } from "@/server/core/errors";
import type { UserRepository } from "@/server/modules/users/user.repository";
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from "./auth.crypto";
import type { AuthRepository } from "./auth.repository";
import type { AuthSession, ClientMeta, IssuedSession, LoginInput, SignUpInput } from "./auth.types";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export class AuthService {
  // Hashed once on first use; verifying against it when the email is unknown
  // makes "no such user" take as long as "wrong password".
  private dummyHash?: Promise<string>;

  constructor(
    private readonly auth: AuthRepository,
    private readonly users: UserRepository,
  ) {}

  async signUp(input: SignUpInput, meta: ClientMeta): Promise<IssuedSession> {
    if (await this.users.findByEmail(input.email)) {
      throw new ConflictError("An account with this email already exists");
    }
    const user = await this.auth.createUserWithCredential({
      email: input.email,
      name: input.name,
      passwordHash: await hashPassword(input.password),
    });
    return this.issueSession(user.id, meta);
  }

  async login(input: LoginInput, meta: ClientMeta): Promise<IssuedSession> {
    const credential = await this.auth.findCredentialByEmail(input.email);
    const hash = credential?.passwordHash ?? (await this.getDummyHash());
    const valid = await verifyPassword(input.password, hash);
    if (!credential || !valid) throw new UnauthorizedError("Invalid email or password");
    return this.issueSession(credential.userId, meta);
  }

  async logout(token: string) {
    await this.auth.deleteSessionByTokenHash(hashSessionToken(token));
  }

  /** Resolves a cookie token to its session, or null if unknown or expired. */
  async getSession(token: string): Promise<AuthSession | null> {
    const session = await this.auth.findSessionByTokenHash(hashSessionToken(token));
    if (!session) return null;
    if (session.expiresAt <= new Date()) {
      await this.auth.deleteSession(session.id);
      return null;
    }
    return { user: session.user, expiresAt: session.expiresAt };
  }

  private async issueSession(userId: string, meta: ClientMeta): Promise<IssuedSession> {
    const token = generateSessionToken();
    const session = await this.auth.createSession({
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      ...meta,
    });
    return { token, user: session.user, expiresAt: session.expiresAt };
  }

  private getDummyHash() {
    this.dummyHash ??= hashPassword(generateSessionToken());
    return this.dummyHash;
  }
}
