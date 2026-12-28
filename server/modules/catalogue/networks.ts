import "server-only";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import type { KeepgoClient } from "@/server/modules/keepgo/client";
import { KeepgoError } from "@/server/modules/keepgo/errors";
import type { KeepgoNetworks } from "@/server/modules/keepgo/schemas";
import { countryCode } from "./countries";

/** Keepgo allows 60 calls a minute, and purchases come first. */
const PER_RUN = 15;
/** After reading every bundle, how long until the next round. */
const REST_MS = 6 * 60 * 60_000;
/** Trouble with the connection or our account, rather than with one bundle. */
const isOutage = (status: number | null) => status === null || status === 401 || status === 403 || status === 429;

/** Where the round is: the last bundle read, and when the next round may start. */
export type NetworksProgress = { afterId: number; restUntil: number };

/**
 * Keepgo's bundle list leaves out the networks; only a bundle's own page has
 * them. So they're read a few bundles at a time, round after round.
 */
export async function refreshNetworks(
  db: PrismaClient,
  keepgo: Pick<KeepgoClient, "getBundleNetworks">,
  progress: NetworksProgress | null,
  now = Date.now(),
): Promise<NetworksProgress | null> {
  if (progress && now < progress.restUntil) return progress;
  const afterId = progress?.afterId ?? 0;
  const bundles = await db.bundle.findMany({
    where: { isActive: true, isEsim: true, id: { gt: afterId } },
    orderBy: { id: "asc" },
    take: PER_RUN,
    select: { id: true },
  });
  for (const { id } of bundles) {
    try {
      const networks = byCountry(await keepgo.getBundleNetworks(id));
      // An empty answer doesn't erase what we know.
      if (Object.keys(networks).length) await db.bundle.update({ where: { id }, data: { networks } });
    } catch (error) {
      if (!(error instanceof KeepgoError) || isOutage(error.status)) throw error;
      console.error(`[networks] bundle ${id} skipped:`, error.message);
    }
  }
  if (bundles.length === PER_RUN) return { afterId: bundles[PER_RUN - 1].id, restUntil: 0 };
  // Nothing at all to read: the catalogue hasn't been filled yet.
  if (bundles.length === 0 && afterId === 0) return null;
  return { afterId: 0, restUntil: now + REST_MS };
}

/** Networks of a country we can't name go under "*", so they still show. */
function byCountry(networks: KeepgoNetworks): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const { title, local_networks } of networks) {
    if (!local_networks?.length) continue;
    const code = countryCode(title) ?? "*";
    result[code] = [...new Set([...(result[code] ?? []), ...local_networks])];
  }
  return result;
}
