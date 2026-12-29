import { requestLocale } from "@/lib/i18n/request";
import { supportChatService } from "@/server/container";
import { created, ok, parseBody, parseQuery, route } from "@/server/core/http";
import { chatPollQuery, startChatSchema } from "@/server/modules/support/chat.schema";
import { setSupportToken } from "@/server/modules/support/chat.cookie";
import { chatVisitor } from "@/server/modules/support/chat.visitor";

/** The visitor's chat and messages (polled while the chat window is open). */
export const GET = route(async (req) => {
  const query = parseQuery(req, chatPollQuery);
  return ok(await supportChatService.poll(await chatVisitor(req), query), {
    headers: { "Cache-Control": "no-store" },
  });
});

/** Starts a chat (or adds to the visitor's open one). */
export const POST = route(async (req) => {
  const input = await parseBody(req, startChatSchema);
  const { token } = await supportChatService.start(await chatVisitor(req), input, requestLocale(req));
  if (token) await setSupportToken(token);
  return created({ started: true });
});
