import type { DbClient } from "@/lib/db";

/** What `verifications.value` holds: the code's digest plus failed attempts so far. */
export type StoredCode = {
  digest: string;
  attempts: number;
  /** Email changes only: the new address the code was sent to. */
  email?: string;
};

export class VerificationRepository {
  constructor(private readonly db: DbClient) {}

  async find(identifier: string) {
    const row = await this.db.verification.findFirst({
      where: { identifier },
      orderBy: { createdAt: "desc" },
    });
    if (!row) return null;
    return { ...row, code: JSON.parse(row.value) as StoredCode };
  }

  /** Replaces any earlier code for the identifier, so only the newest one works. */
  async replace(identifier: string, code: StoredCode, expiresAt: Date) {
    await this.db.verification.deleteMany({ where: { identifier } });
    return this.db.verification.create({
      data: { identifier, value: JSON.stringify(code), expiresAt },
    });
  }

  async updateCode(id: string, code: StoredCode) {
    await this.db.verification.update({ where: { id }, data: { value: JSON.stringify(code) } });
  }

  async deleteAll(identifier: string) {
    await this.db.verification.deleteMany({ where: { identifier } });
  }
}
