import { supportChatService } from "@/server/container";
import { created, parseBody, route } from "@/server/core/http";
import { chatMessageSchema } from "@/server/modules/support/chat.schema";
import { chatVisitor } from "@/server/modules/support/chat.visitor";

/** A message from the customer into their open chat. */
export const POST = route(async (req) => {
  const { body } = await parseBody(req, chatMessageSchema);
  return created(await supportChatService.send(await chatVisitor(req), body));
});
