import "server-only";
import type { NextRequest } from "next/server";
import { getClientMeta } from "@/server/modules/auth/auth.cookie";
import { getOptionalSession } from "@/server/modules/auth/auth.guard";
import { readSupportToken } from "./chat.cookie";
import type { Visitor } from "./chat.service";

/** The session, chat cookie and IP of the request, for SupportChatService. */
export async function chatVisitor(req: NextRequest): Promise<Visitor> {
  const [session, token] = await Promise.all([getOptionalSession(), readSupportToken()]);
  return { user: session?.user ?? null, token, ip: getClientMeta(req).ipAddress };
}
