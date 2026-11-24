import type { DbClient } from "@/lib/db";
import { UserRole, type Currency } from "@/lib/generated/prisma/enums";
import { publicUserSelect } from "@/server/modules/users/user.repository";
import type { ClientMeta } from "./auth.types";

/** Better Auth's provider id for email + password accounts. */
export const CREDENTIAL_PROVIDER = "credential";
const GOOGLE_PROVIDER = "google";

export class AuthRepository {
  constructor(private readonly db: DbClient) {}

  async findGoogleUser(subject: string) {
    const account = await this.db.account.findUnique({
      where: { providerId_accountId: { providerId: GOOGLE_PROVIDER, accountId: subject } },
      select: { user: { select: publicUserSelect } },
    });
    return account?.user;
  }

  findGoogleAccount(userId: string) {
    return this.db.account.findFirst({
      where: { userId, providerId: GOOGLE_PROVIDER },
      select: { createdAt: true },
    });
  }

  createGoogleUser({ subject, email, name }: { subject: string; email: string; name?: string }) {
    return this.db.user.create({
      data: {
        email,
        name,
        emailVerified: true,
        accounts: { create: { providerId: GOOGLE_PROVIDER, accountId: subject } },
      },
      select: publicUserSelect,
    });
  }

  /**
   * Google sign-in for an email that already has an account. Google has
   * confirmed the address, so the Google login is linked to that account.
   *
   * If the account's email was never verified, whoever set its password may
   * not own the inbox (someone can sign up with another person's address).
   * Then the password and any open sessions are removed and the email is
   * marked verified, so only the inbox owner keeps access; they can set a new
   * password with "Forgot password".
   *
   * Returns null when the account is already linked to a different Google
   * login. Staff accounts are returned unlinked, for the caller to reject.
   */
  linkGoogleByEmail({ subject, email }: { subject: string; email: string }) {
    return this.db.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { email },
        select: { ...publicUserSelect, accounts: { where: { providerId: GOOGLE_PROVIDER }, select: { id: true } } },
      });
      if (!user || user.accounts.length > 0) return null;
      const { accounts: _accounts, ...publicUser } = user;
      if (publicUser.role !== UserRole.CUSTOMER) return publicUser;

      await tx.account.create({ data: { userId: user.id, providerId: GOOGLE_PROVIDER, accountId: subject } });
      if (!publicUser.emailVerified) {
        await tx.account.deleteMany({ where: { userId: user.id, providerId: CREDENTIAL_PROVIDER } });
        await tx.session.deleteMany({ where: { userId: user.id } });
        await tx.user.update({ where: { id: user.id }, data: { emailVerified: true } });
        return { ...publicUser, emailVerified: true };
      }
      return publicUser;
    });
  }

  linkGoogleAccount(userId: string, subject: string) {
    return this.db.account.create({ data: { userId, providerId: GOOGLE_PROVIDER, accountId: subject } });
  }

  async findCredentialByEmail(email: string) {
    const account = await this.db.account.findFirst({
      where: { providerId: CREDENTIAL_PROVIDER, user: { email } },
      select: { userId: true, password: true },
    });
    return account?.password ? { userId: account.userId, passwordHash: account.password } : null;
  }

  /** User + credential account in one statement, so a half-created user can't exist. */
  createUserWithCredential(data: {
    email: string;
    name?: string;
    preferredCurrency: Currency;
    passwordHash: string;
  }) {
    return this.db.user.create({
      data: {
        email: data.email,
        name: data.name,
        preferredCurrency: data.preferredCurrency,
        accounts: {
          create: {
            providerId: CREDENTIAL_PROVIDER,
            accountId: data.email,
            password: data.passwordHash,
          },
        },
      },
      select: publicUserSelect,
    });
  }

  createSession(data: { userId: string; tokenHash: string; expiresAt: Date } & ClientMeta) {
    return this.db.session.create({
      data: {
        userId: data.userId,
        token: data.tokenHash,
        expiresAt: data.expiresAt,
        ipAddress: data.ipAddress,
        userAgent: data.userAgent,
      },
      select: { expiresAt: true, user: { select: publicUserSelect } },
    });
  }

  findSessionByTokenHash(tokenHash: string) {
    return this.db.session.findUnique({
      where: { token: tokenHash },
      select: { id: true, expiresAt: true, user: { select: publicUserSelect } },
    });
  }

  async deleteSessionByTokenHash(tokenHash: string) {
    await this.db.session.deleteMany({ where: { token: tokenHash } });
  }

  /**
   * Sets the email + password login's password, creating that login for
   * accounts that so far only signed in with Google or Apple.
   */
  async setPassword(userId: string, email: string, passwordHash: string) {
    const existing = await this.db.account.findFirst({
      where: { userId, providerId: CREDENTIAL_PROVIDER },
      select: { id: true },
    });
    if (existing) {
      await this.db.account.update({ where: { id: existing.id }, data: { password: passwordHash } });
    } else {
      await this.db.account.create({
        data: { userId, providerId: CREDENTIAL_PROVIDER, accountId: email, password: passwordHash },
      });
    }
  }

  async deleteSessionsForUser(userId: string) {
    const { count } = await this.db.session.deleteMany({ where: { userId } });
    return count;
  }

  async deleteSession(id: string) {
    await this.db.session.deleteMany({ where: { id } });
  }
}
