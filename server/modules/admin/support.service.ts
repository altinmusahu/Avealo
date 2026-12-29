import "server-only";
import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import { SupportSender, SupportStatus } from "@/lib/generated/prisma/enums";
import { NotFoundError } from "@/server/core/errors";
import type { Mailer } from "@/server/core/mailer";
import { chatReplyEmail } from "@/server/modules/support/chat.emails";
import { chatMessageSelect, toChatMessage } from "@/server/modules/support/chat.service";
import { languageFor } from "@/server/modules/users/language";
import type { PublicUser } from "@/server/modules/users/user.types";
import { ADMIN_PAGE_SIZE, pageArgs } from "./admin.shared";
import type { SupportQuery } from "./admin.schema";

/** A customer who hasn't had the chat open for this long gets an email about a reply. */
const AWAY_AFTER_MS = 2 * 60 * 1000;
/** Messages shown when a conversation is opened. */
const HISTORY_LIMIT = 500;

export class AdminSupportService {
  constructor(
    private readonly db: PrismaClient,
    private readonly mailer: Mailer,
    private readonly supportInbox: string,
  ) {}

  /** Open chats with a customer message the team hasn't read yet. */
  private unreadWhere(): Prisma.SupportConversationWhereInput {
    return {
      status: SupportStatus.OPEN,
      OR: [{ agentReadAt: null }, { customerMessageAt: { gt: this.db.supportConversation.fields.agentReadAt } }],
    };
  }

  unreadCount() {
    return this.db.supportConversation.count({ where: this.unreadWhere() });
  }

  async list({ status, page }: SupportQuery) {
    const where: Prisma.SupportConversationWhereInput = { status };
    const [rows, total, byStatus, unread] = await Promise.all([
      this.db.supportConversation.findMany({
        where,
        orderBy: { lastMessageAt: "desc" },
        ...pageArgs(page),
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          userId: true,
          lastMessageAt: true,
          customerMessageAt: true,
          agentReadAt: true,
          messages: { orderBy: { createdAt: "desc" }, take: 1, select: { sender: true, body: true } },
        },
      }),
      this.db.supportConversation.count({ where }),
      this.db.supportConversation.groupBy({ by: ["status"], _count: { _all: true } }),
      this.unreadCount(),
    ]);

    const counts = { OPEN: 0, CLOSED: 0, unread };
    for (const row of byStatus) counts[row.status] = row._count._all;

    return {
      rows: rows.map(({ messages, customerMessageAt, agentReadAt, ...row }) => ({
        ...row,
        unread: row.status === SupportStatus.OPEN && (!agentReadAt || customerMessageAt > agentReadAt),
        last: messages[0] ?? null,
      })),
      total,
      page,
      pageSize: ADMIN_PAGE_SIZE,
      counts,
    };
  }

  /** One conversation with its history; opening it marks it read for the team. */
  async get(id: string) {
    const chat = await this.db.supportConversation.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        createdAt: true,
        closedAt: true,
        user: { select: { id: true, email: true, name: true } },
      },
    });
    if (!chat) return null;
    const { messages } = await this.poll(id);
    return { ...chat, messages };
  }

  /** For the open conversation view, which polls every few seconds. */
  async poll(id: string, after?: string) {
    const chat = await this.db.supportConversation.findUnique({ where: { id }, select: { status: true } });
    if (!chat) throw new NotFoundError("Conversation");
    const [rows] = await Promise.all([
      this.db.supportMessage.findMany({
        where: { conversationId: id, ...(after && { createdAt: { gte: new Date(after) } }) },
        orderBy: { createdAt: "desc" },
        take: HISTORY_LIMIT,
        select: chatMessageSelect,
      }),
      this.db.supportConversation.update({ where: { id }, data: { agentReadAt: new Date() } }),
    ]);
    return { status: chat.status, messages: rows.reverse().map((row) => toChatMessage(row, true)) };
  }

  /**
   * Adds the team's reply (reopening a closed chat). If the customer hasn't
   * had the chat window open for a couple of minutes, they get the reply by
   * email too — once per run of replies, not once per message.
   */
  async reply(id: string, admin: PublicUser, body: string) {
    const chat = await this.db.supportConversation.findUnique({ where: { id }, include: { user: { select: { locale: true } } } });
    if (!chat) throw new NotFoundError("Conversation");

    const now = new Date();
    const [message] = await this.db.$transaction([
      this.db.supportMessage.create({
        data: { conversationId: id, sender: SupportSender.AGENT, authorId: admin.id, body, createdAt: now },
        select: chatMessageSelect,
      }),
      this.db.supportConversation.update({
        where: { id },
        data: { lastMessageAt: now, agentReadAt: now, status: SupportStatus.OPEN, closedAt: null },
      }),
    ]);

    const away = !chat.customerReadAt || now.getTime() - chat.customerReadAt.getTime() > AWAY_AFTER_MS;
    const alreadyEmailed =
      chat.customerNotifiedAt !== null && (!chat.customerReadAt || chat.customerNotifiedAt > chat.customerReadAt);
    if (away && !alreadyEmailed) {
      try {
        const locale = await languageFor(this.db, chat.id, chat.user);
        await this.mailer.send(await chatReplyEmail(chat, body, this.supportInbox, locale));
        await this.db.supportConversation.update({ where: { id }, data: { customerNotifiedAt: now } });
      } catch (err) {
        console.error("Chat reply email failed:", (err as Error).message);
      }
    }
    return toChatMessage(message, true);
  }

  async setStatus(id: string, status: SupportStatus) {
    await this.db.supportConversation.update({
      where: { id },
      data: { status, closedAt: status === SupportStatus.CLOSED ? new Date() : null },
    });
    return { status };
  }
}
