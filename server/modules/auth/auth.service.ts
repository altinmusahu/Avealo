import { ConflictError, UnauthorizedError } from "@/server/core/errors";
import type { UserRepository } from "@/server/modules/users/user.repository";
import { generateSessionToken, hashPassword, sha256, verifyPassword } from "./auth.crypto";
import type { AuthRepository } from "./auth.repository";
import type { AuthSession, ClientMeta, IssuedSession, LoginInput, SignUpInput } from "./auth.types";
import type { EmailVerificationService } from "./email-verification.service";

const DAY_MS = 24 * 60 * 60 * 1000;
/** "Keep me signed in" ticked. */
export const PERSISTENT_SESSION_TTL_MS = 30 * DAY_MS;
/** Unticked: the cookie dies with the browser, and the server forgets it after a day regardless. */
export const BROWSER_SESSION_TTL_MS = DAY_MS;

export class AuthService {
  // Hashed once on first use; verifying against it when the email is unknown
  // makes "no such user" take as long as "wrong password".
  private dummyHash?: Promise<string>;

  constructor(
    private readonly auth: AuthRepository,
    private readonly users: UserRepository,
    private readonly emailVerification: EmailVerificationService,
  ) {}

  async signUp(input: SignUpInput, meta: ClientMeta): Promise<IssuedSession> {
    if (await this.users.findByEmail(input.email)) {
      throw new ConflictError("An account with this email already exists");
    }
    const user = await this.auth.createUserWithCredential({
      email: input.email,
      name: input.name,
      preferredCurrency: input.preferredCurrency,
      passwordHash: await hashPassword(input.password),
    });

    // The account exists either way; a mail hiccup is recoverable with "resend code".
    await this.emailVerification.sendCode(user).catch((err) => {
      console.error("Failed to send verification email", err);
    });

    return this.issueSession(user.id, meta, true);
  }

  async login(input: LoginInput, meta: ClientMeta): Promise<IssuedSession> {
    const credential = await this.auth.findCredentialByEmail(input.email);
    const hash = credential?.passwordHash ?? (await this.getDummyHash());
    const valid = await verifyPassword(input.password, hash);
    if (!credential || !valid) throw new UnauthorizedError("Invalid email or password");
    return this.issueSession(credential.userId, meta, input.rememberMe);
  }

  async logout(token: string) {
    await this.auth.deleteSessionByTokenHash(sha256(token));
  }

  /** Resolves a cookie token to its session, or null if unknown or expired. */
  async getSession(token: string): Promise<AuthSession | null> {
    const session = await this.auth.findSessionByTokenHash(sha256(token));
    if (!session) return null;
    if (session.expiresAt <= new Date()) {
      await this.auth.deleteSession(session.id);
      return null;
    }
    return { user: session.user, expiresAt: session.expiresAt };
  }

  private async issueSession(
    userId: string,
    meta: ClientMeta,
    persistent: boolean,
  ): Promise<IssuedSession> {
    const token = generateSessionToken();
    const ttl = persistent ? PERSISTENT_SESSION_TTL_MS : BROWSER_SESSION_TTL_MS;
    const session = await this.auth.createSession({
      userId,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + ttl),
      ...meta,
    });
    return { token, persistent, user: session.user, expiresAt: session.expiresAt };
  }

  private getDummyHash() {
    this.dummyHash ??= hashPassword(generateSessionToken());
    return this.dummyHash;
  }
}
