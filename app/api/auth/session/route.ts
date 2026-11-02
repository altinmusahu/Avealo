import { ok, route } from "@/server/core/http";
import { requireSession } from "@/server/modules/auth/auth.guard";

export const GET = route(async () => ok(await requireSession()));
