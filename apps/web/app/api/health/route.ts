import { getContainer, getLogger } from "@route66/core";

export const dynamic = "force-dynamic";

/** Liveness + database check for Railway's healthcheck. Not wrapped in withRoute (no access log noise). */
export async function GET() {
  try {
    await getContainer().repos.system.ping();
    return Response.json({ status: "ok", db: "ok" });
  } catch (error) {
    getLogger().error({ err: error }, "health check failed");
    return Response.json({ status: "error", db: "unreachable" }, { status: 503 });
  }
}
