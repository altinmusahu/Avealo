import { z } from "zod";

export const CHAT_MESSAGE_MAX = 2000;

const body = z
  .string()
  .trim()
  .min(1, "Write a message")
  .max(CHAT_MESSAGE_MAX, "Keep it under 2,000 characters");

/** Starts a chat. Signed-in customers can leave out name and email: their account's are used. */
export const startChatSchema = z
  .object({
    name: z.string().trim().min(1, "Enter your name").max(100).optional(),
    email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")).optional(),
    message: body,
  })
  .strict();

export const chatMessageSchema = z.object({ body }).strict();

/**
 * Polling: `after` returns only messages from that moment on (the client
 * merges by id, so the overlap at the boundary is harmless); `seen=1` means
 * the chat window is open, which marks the team's replies as read.
 */
export const chatPollQuery = z.object({
  after: z.iso.datetime().optional().catch(undefined),
  seen: z.enum(["1"]).optional().catch(undefined),
});

export type StartChatInput = z.output<typeof startChatSchema>;
export type ChatPollQuery = z.output<typeof chatPollQuery>;
