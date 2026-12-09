import { adminSupportService } from "@/server/container";
import { created, ok, parseBody, parseParams, parseQuery } from "@/server/core/http";
import { adminRoute } from "@/server/modules/admin/admin.http";
import { adminIdParams } from "@/server/modules/admin/admin.schema";
import { chatMessageSchema, chatPollQuery } from "@/server/modules/support/chat.schema";

type Ctx = RouteContext<"/api/admin/support/[id]/messages">;

/** New messages in a conversation (polled by the open conversation view). */
export const GET = adminRoute<Ctx>(async (req, ctx) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  const { after } = parseQuery(req, chatPollQuery);
  return ok(await adminSupportService.poll(id, after), { headers: { "Cache-Control": "no-store" } });
});

/** The team's reply. */
export const POST = adminRoute<Ctx>(async (req, ctx, admin) => {
  const { id } = await parseParams(ctx.params, adminIdParams);
  const { body } = await parseBody(req, chatMessageSchema);
  return created(await adminSupportService.reply(id, admin, body));
});
