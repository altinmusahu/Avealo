import { timingSafeEqual } from "node:crypto";
import type { Locale } from "@/lib/i18n/config";
import { ConflictError, UnauthorizedError, ValidationError } from "@/server/core/errors";
import type { UserRepository } from "@/server/modules/users/user.repository";
import type { PublicUser } from "@/server/modules/users/user.types";
import { generateSessionToken, hashPassword, sha256, verifyPassword } from "./auth.crypto";
import type { AuthRepository } from "./auth.repository";
import { UserRole } from "@/lib/generated/prisma/enums";
import { Prisma } from "@/lib/generated/prisma/client";
import type {
  AdminLoginInput,
  AuthSession,
  ChangePasswordInput,
  ClientMeta,
  IssuedSession,
  LoginInput,
  SignUpInput,
} from "./auth.types";
import type { EmailVerificationService } from "./email-verification.service";
import { GOOGLE_APP_CODE_TTL_MS, googleChallenge } from "./google";

type GoogleIdentity = { subject: string; email: string; name?: string };

const DAY_MS = 24 * 60 * 60 * 1000;
/** "Keep me signed in" ticked. */
export const PERSISTENT_SESSION_TTL_MS = 30 * DAY_MS;
/** Unticked: the cookie dies with the browser, and the server forgets it after a day regardless. */
export const BROWSER_SESSION_TTL_MS = DAY_MS;
/** Admin panel sessions: browser-only cookie, and the server forgets them after 12 hours. */
export const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export class AuthService {
  // Hashed once on first use; verifying against it when the email is unknown
  // makes "no such user" take as long as "wrong password".
  private dummyHash?: Promise<string>;

  constructor(
    private readonly auth: AuthRepository,
    private readonly users: UserRepository,
    private readonly emailVerification: EmailVerificationService,
  ) {}

  /** `locale` is the language of the sign-up page, null when unknown (the mobile app). */
  async signUp(input: SignUpInput, meta: ClientMeta, locale: Locale | null = null): Promise<IssuedSession> {
    if (await this.users.findByEmail(input.email)) {
      throw new ConflictError("An account with this email already exists");
    }
    const user = await this.auth.createUserWithCredential({
      email: input.email,
      name: input.name,
      preferredCurrency: input.preferredCurrency,
      locale: locale ?? undefined,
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
    // Guest purchases made while signed out join a verified account at its next sign-in.
    const user = await this.users.findById(credential.userId);
    if (user?.emailVerified) await this.users.claimGuestOrders(user.id, user.email);
    return this.issueSession(credential.userId, meta, input.rememberMe);
  }

  async loginWithGoogle(identity: GoogleIdentity, meta: ClientMeta, locale: Locale | null = null) {
    const user = await this.resolveGoogleUser(identity, locale);
    // Staff accounts may use Google too. The session cookie is host-only, so this
    // signs in to the public site; the admin panel host keeps its password sign-in.
    return this.issueSession(user.id, meta, false);
  }

  /**
   * Google sign-in for the mobile app, step one: the browser flow ends here
   * without a cookie. The app receives a one-time code, valid for two minutes,
   * that only the holder of the PKCE verifier behind `codeChallenge` can redeem.
   */
  async issueGoogleAppCode(identity: GoogleIdentity, codeChallenge: string) {
    const user = await this.resolveGoogleUser(identity);
    const code = generateSessionToken();
    await this.auth.createGoogleAppCode({
      codeHash: sha256(code),
      userId: user.id,
      codeChallenge,
      expiresAt: new Date(Date.now() + GOOGLE_APP_CODE_TTL_MS),
    });
    return code;
  }

  /** Step two: the app trades the code and its verifier for a 30-day session. */
  async exchangeGoogleAppCode(input: { code: string; codeVerifier: string }, meta: ClientMeta) {
    const stored = await this.auth.findGoogleAppCode(sha256(input.code));
    const invalid = new UnauthorizedError("Invalid or expired code");
    if (!stored || stored.usedAt || stored.expiresAt <= new Date()) throw invalid;
    const expected = Buffer.from(stored.codeChallenge);
    const actual = Buffer.from(googleChallenge(input.codeVerifier));
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) throw invalid;
    if (!(await this.auth.claimGoogleAppCode(stored.id))) throw invalid;
    return this.issueSession(stored.userId, meta, true);
  }

  /** The account for a Google login: found, created, or linked by verified email. */
  private async resolveGoogleUser(identity: GoogleIdentity, locale: Locale | null = null) {
    let user = await this.auth.findGoogleUser(identity.subject);
    if (!user) {
      try {
        user = await this.auth.createGoogleUser({ ...identity, locale: locale ?? undefined });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
        // The email already has an account (or a parallel sign-in just linked it): connect Google to it.
        user =
          (await this.auth.findGoogleUser(identity.subject)) ??
          (await this.auth.linkGoogleByEmail(identity)) ??
          undefined;
        if (!user) throw new ConflictError();
      }
    }
    if (user.emailVerified) await this.users.claimGuestOrders(user.id, user.email);
    return user;
  }

  async linkGoogle(user: AuthSession["user"], identity: { subject: string; email: string }) {
    if (!user.emailVerified || user.email !== identity.email) {
      throw new UnauthorizedError();
    }
    try {
      await this.auth.linkGoogleAccount(user.id, identity.subject);
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
      if ((await this.auth.findGoogleUser(identity.subject))?.id !== user.id) throw new ConflictError();
    }
  }

  findGoogleAccount(userId: string) {
    return this.auth.findGoogleAccount(userId);
  }

  async hasPassword(userId: string) {
    return (await this.auth.findPasswordHash(userId)) !== null;
  }

  /**
   * Changes the password of a signed-in user who knows the current one, then
   * signs out every other device; the session making the change stays.
   */
  async changePassword(user: PublicUser, { currentPassword, newPassword }: ChangePasswordInput, currentToken: string) {
    const hash = await this.auth.findPasswordHash(user.id);
    if (!hash) throw new ValidationError("Your account doesn’t have a password yet");
    if (!(await verifyPassword(currentPassword, hash))) {
      throw new ValidationError("Invalid request", { fieldErrors: { currentPassword: ["That password isn’t right"] } });
    }
    if (newPassword === currentPassword) {
      throw new ValidationError("Invalid request", { fieldErrors: { newPassword: ["Choose a password you don’t use already"] } });
    }
    await this.auth.setPassword(user.id, user.email, await hashPassword(newPassword));
    return { signedOutSessions: await this.auth.deleteOtherSessions(user.id, sha256(currentToken)) };
  }

  /**
   * Admin panel sign-in. Non-admins and unverified admins get the same
   * "invalid" answer as a wrong password, so the admin host reveals nothing
   * about which emails exist or who is staff. The session is browser-only
   * and short-lived.
   */
  async loginAdmin(input: AdminLoginInput, meta: ClientMeta): Promise<IssuedSession> {
    const credential = await this.auth.findCredentialByEmail(input.email);
    const hash = credential?.passwordHash ?? (await this.getDummyHash());
    const valid = await verifyPassword(input.password, hash);
    if (!credential || !valid) throw new UnauthorizedError("Invalid email or password");

    const user = await this.users.findById(credential.userId);
    if (!user || user.role !== UserRole.ADMIN || !user.emailVerified) {
      throw new UnauthorizedError("Invalid email or password");
    }
    return this.issueSession(user.id, meta, false, ADMIN_SESSION_TTL_MS);
  }

  /** Signs a user out everywhere, e.g. after an admin changes their role. */
  async revokeAllSessions(userId: string) {
    return this.auth.deleteSessionsForUser(userId);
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
    ttl = persistent ? PERSISTENT_SESSION_TTL_MS : BROWSER_SESSION_TTL_MS,
  ): Promise<IssuedSession> {
    const token = generateSessionToken();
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
