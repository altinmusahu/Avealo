import type { Db } from "@route66/db";
import { createAuth } from "./auth.ts";
import { getDb } from "./db.ts";
import { getEnv, type Env } from "./env.ts";
import { getLogger, type Logger } from "./logger.ts";
import {
  createLogEmailSender,
  createResendEmailSender,
  type EmailSender,
} from "./notifications/email.ts";
import { createRepositories } from "./repositories/index.ts";
import { createCatalogueService } from "./services/catalogue-service.ts";
import { createCouponService } from "./services/coupon-service.ts";
import { createUserService } from "./services/user-service.ts";

export type ContainerDeps = {
  db: Db;
  env: Env;
  logger: Logger;
  /** Override in tests; defaults to the transport selected by EMAIL_PROVIDER. */
  email?: EmailSender;
};

function createEmailSender(env: Env, logger: Logger): EmailSender {
  if (env.EMAIL_PROVIDER === "resend" && env.RESEND_API_KEY) {
    return createResendEmailSender({ apiKey: env.RESEND_API_KEY, from: env.EMAIL_FROM });
  }
  return createLogEmailSender(logger.child({ component: "email" }));
}

/**
 * Composition root: wires repositories and services with plain factory functions.
 * Tests call this with their own db / fakes; apps use getContainer().
 */
export function createContainer({ db, env, logger, email }: ContainerDeps) {
  const repos = createRepositories(db);
  const emailSender = email ?? createEmailSender(env, logger);

  const userService = createUserService({ db, repos, logger });
  const catalogueService = createCatalogueService({ repos, activeProviderSlug: env.ESIM_PROVIDER });
  const couponService = createCouponService({ repos });
  const auth = createAuth({ db, env, logger, email: emailSender, userService });

  return {
    db,
    env,
    logger,
    repos,
    email: emailSender,
    auth,
    services: { catalogue: catalogueService, coupon: couponService, user: userService },
  };
}

export type Container = ReturnType<typeof createContainer>;

let container: Container | undefined;

export function getContainer(): Container {
  container ??= createContainer({ db: getDb(), env: getEnv(), logger: getLogger() });
  return container;
}
