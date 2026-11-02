import type { Db } from "@route66/db";
import { getDb } from "./db.ts";
import { getEnv, type Env } from "./env.ts";
import { getLogger, type Logger } from "./logger.ts";
import { createRepositories } from "./repositories/index.ts";

export type ContainerDeps = { db: Db; env: Env; logger: Logger };

/**
 * Composition root: wires repositories and services with plain factory functions.
 * Tests call this with their own db / fakes; apps use getContainer().
 */
export function createContainer({ db, env, logger }: ContainerDeps) {
  const repos = createRepositories(db);

  return { db, env, logger, repos };
}

export type Container = ReturnType<typeof createContainer>;

let container: Container | undefined;

export function getContainer(): Container {
  container ??= createContainer({ db: getDb(), env: getEnv(), logger: getLogger() });
  return container;
}
