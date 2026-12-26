import "server-only";
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import type { Mailer } from "@/server/core/mailer";
import { getSettings } from "@/server/modules/catalogue/settings";
import { redact } from "@/server/modules/keepgo/errors";
import { acquireLease, releaseLease } from "./lease";

const HOUR = 60 * 60 * 1000;

/** Tells the team that something needs a person. The same alert is sent at most once every six hours. */
export class Alerts {
  constructor(
    private readonly db: PrismaClient,
    private readonly mailer: Mailer,
    private readonly fallbackInbox: string,
  ) {}

  async raise(key: string, subject: string, text: string, everyMs = 6 * HOUR) {
    const body = redact(text);
    console.warn(`[alert] ${subject}: ${body}`);
    const name = `alert:${key}`;
    const owner = randomUUID();
    if (!(await acquireLease(this.db, name, owner, everyMs))) return;
    const { alertEmail } = await getSettings(this.db);
    try {
      await this.mailer.send({
        to: alertEmail || this.fallbackInbox,
        subject: `[Avealo] ${subject}`,
        text: `${body}\n\nOpen the admin panel › Fulfilment to see what's waiting.`,
      });
    } catch (error) {
      console.error(`Alert "${key}" couldn’t be emailed:`, (error as Error).message);
      await releaseLease(this.db, name, owner); // So the next occurrence tries again.
    }
  }

  /** The problem is over: the next occurrence alerts straight away. */
  async clear(key: string) {
    await this.db.workerState.updateMany({ where: { key: `alert:${key}` }, data: { lockedBy: null, lockedUntil: null } });
  }
}
