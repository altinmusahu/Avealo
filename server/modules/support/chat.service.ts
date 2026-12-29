import "server-only";
import type { Prisma, PrismaClient, SupportConversation } from "@/lib/generated/prisma/client";
import { SupportSender, SupportStatus } from "@/lib/generated/prisma/enums";
import type { Locale } from "@/lib/i18n/config";
import { ConflictError, NotFoundError, TooManyRequestsError, ValidationError } from "@/server/core/errors";
import type { Mailer } from "@/server/core/mailer";
import type { RateLimiter } from "@/server/core/rate-limit";
import { generateSessionToken, sha256 } from "@/server/modules/auth/auth.crypto";
import { rememberLanguage } from "@/server/modules/users/language";
import type { PublicUser } from "@/server/modules/users/user.types";
import { newChatEmail } from "./chat.emails";
import type { ChatPollQuery, StartChatInput } from "./chat.schema";

/** Who is asking: their session (if any), their chat cookie (if any) and IP. */
export type Visitor = { user: PublicUser | null; token: string | null; ip: string | null };

/** What the browser sees of a message. */
export type ChatMessage = {
  id: string;
  sender: SupportSender;
  body: string;
  createdAt: string;
  /** First name of the team member who replied. Only the admin panel gets it; customers see "Avealo". */
  author: string | null;
};

/** A closed chat stays visible this long, so the customer can read the last answer. */
const RECENTLY_CLOSED_MS = 24 * 60 * 60 * 1000;
/** Messages returned when the window first loads. */
const HISTORY_LIMIT = 200;
/** Don't rewrite customerReadAt on every poll: once per this interval is enough. */
const READ_MARK_INTERVAL_MS = 10_000;

export const chatMessageSelect = {
  id: true,
  sender: true,
  body: true,
  createdAt: true,
  author: { select: { firstName: true, name: true } },
} satisfies Prisma.SupportMessageSelect;

type SelectedMessage = Prisma.SupportMessageGetPayload<{ select: typeof chatMessageSelect }>;

export function agentFirstName(author: { firstName: string | null; name: string | null } | null) {
  return author?.firstName?.trim() || author?.name?.trim().split(/\s+/)[0] || null;
}

/** `withAuthor`: name the team member (admin panel). Customers only ever see "Avealo". */
export function toChatMessage(message: SelectedMessage, withAuthor = false): ChatMessage {
  return {
    id: message.id,
    sender: message.sender,
    body: message.body,
    createdAt: message.createdAt.toISOString(),
    author: withAuthor && message.sender === SupportSender.AGENT ? agentFirstName(message.author) : null,
  };
}

/**
 * The customer side of the support chat. The browser polls `poll()` every
 * few seconds while the chat window is open; there is no socket or Redis,
 * so it works the same on one server or several.
 */
export class SupportChatService {
  constructor(
    private readonly db: PrismaClient,
    private readonly mailer: Mailer,
    private readonly supportInbox: string,
    /** Per IP: how many chats can be started. */
    private readonly startLimiter: RateLimiter,
    /** Per conversation: how fast the customer can send messages. */
    private readonly messageLimiter: RateLimiter,
  ) {}

  /**
   * The visitor's current chat: the one their cookie points to, else (when
   * signed in) their latest one. Closed chats only count for a day. A chat
   * that belongs to an account is never shown to anyone else, so a shared
   * computer doesn't leak it after sign-out.
   */
  async findForVisitor({ user, token }: Visitor): Promise<SupportConversation | null> {
    const recentlyClosed = new Date(Date.now() - RECENTLY_CLOSED_MS);
    const isCurrent = (chat: SupportConversation) =>
      chat.status === SupportStatus.OPEN || (chat.closedAt !== null && chat.closedAt > recentlyClosed);

    if (token) {
      const chat = await this.db.supportConversation.findUnique({ where: { accessTokenHash: sha256(token) } });
      if (chat && (!chat.userId || chat.userId === user?.id) && isCurrent(chat)) return chat;
    }
    if (!user) return null;
    return this.db.supportConversation.findFirst({
      where: {
        userId: user.id,
        OR: [{ status: SupportStatus.OPEN }, { closedAt: { gt: recentlyClosed } }],
      },
      orderBy: { lastMessageAt: "desc" },
    });
  }

  async poll(visitor: Visitor, { after, seen }: ChatPollQuery) {
    const chat = await this.findForVisitor(visitor);
    if (!chat) return { conversation: null, messages: [], unread: 0 };

    const rows = await this.db.supportMessage.findMany({
      where: { conversationId: chat.id, ...(after && { createdAt: { gte: new Date(after) } }) },
      orderBy: { createdAt: "desc" },
      take: HISTORY_LIMIT,
      select: chatMessageSelect,
    });

    let unread = 0;
    const now = new Date();
    if (seen) {
      if (!chat.customerReadAt || now.getTime() - chat.customerReadAt.getTime() > READ_MARK_INTERVAL_MS) {
        await this.db.supportConversation.update({ where: { id: chat.id }, data: { customerReadAt: now } });
      }
    } else {
      unread = await this.db.supportMessage.count({
        where: {
          conversationId: chat.id,
          sender: SupportSender.AGENT,
          ...(chat.customerReadAt && { createdAt: { gt: chat.customerReadAt } }),
        },
      });
    }

    return {
      conversation: { id: chat.id, status: chat.status, name: chat.name },
      messages: rows.reverse().map((row) => toChatMessage(row)),
      unread,
    };
  }

  /**
   * Starts a chat, or adds to the open one the visitor already has. Returns
   * the new access token for the cookie when a chat was created.
   */
  async start(visitor: Visitor, input: StartChatInput, locale: Locale | null = null): Promise<{ token: string | null }> {
    const existing = await this.findForVisitor(visitor);
    if (existing?.status === SupportStatus.OPEN) {
      await this.addCustomerMessage(existing, input.message);
      return { token: null };
    }

    const { user } = visitor;
    // Signed in: the account's address, so replies reach the right person.
    const email = user?.email ?? input.email;
    const name = input.name || user?.name?.trim() || user?.firstName?.trim() || email?.split("@")[0];
    if (!email || !name) {
      throw new ValidationError("Invalid request", {
        formErrors: [],
        fieldErrors: {
          ...(!name && { name: ["Enter your name"] }),
          ...(!email && { email: ["Enter a valid email address"] }),
        },
      });
    }

    const limit = this.startLimiter.hit(visitor.ip ?? email);
    if (!limit.allowed) {
      throw new TooManyRequestsError("You’ve started a few chats already — please wait a little", limit.retryAfterSeconds);
    }

    const token = generateSessionToken();
    const now = new Date();
    const chat = await this.db.supportConversation.create({
      data: {
        userId: user?.id ?? null,
        name,
        email,
        accessTokenHash: sha256(token),
        lastMessageAt: now,
        customerMessageAt: now,
        customerReadAt: now,
        messages: { create: { sender: SupportSender.CUSTOMER, body: input.message, createdAt: now } },
      },
    });

    await rememberLanguage(this.db, chat.id, locale);

    try {
      await this.mailer.send(newChatEmail(chat, input.message, this.supportInbox));
    } catch (err) {
      console.error("New chat email failed:", (err as Error).message);
    }
    return { token };
  }

  async send(visitor: Visitor, body: string): Promise<ChatMessage> {
    const chat = await this.findForVisitor(visitor);
    if (!chat) throw new NotFoundError("Chat");
    if (chat.status === SupportStatus.CLOSED) throw new ConflictError("This chat was closed — start a new one to keep talking");
    return this.addCustomerMessage(chat, body);
  }

  private async addCustomerMessage(chat: SupportConversation, body: string) {
    const limit = this.messageLimiter.hit(chat.id);
    if (!limit.allowed) {
      throw new TooManyRequestsError("You’re sending messages very fast — please wait a moment", limit.retryAfterSeconds);
    }
    const now = new Date();
    const [message] = await this.db.$transaction([
      this.db.supportMessage.create({
        data: { conversationId: chat.id, sender: SupportSender.CUSTOMER, body, createdAt: now },
        select: chatMessageSelect,
      }),
      this.db.supportConversation.update({
        where: { id: chat.id },
        data: { lastMessageAt: now, customerMessageAt: now, customerReadAt: now },
      }),
    ]);
    return toChatMessage(message);
  }
}
