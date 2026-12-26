import "server-only";
import { db } from "@/lib/db";
import { alerts, checkoutService, deliveryMailer, fulfilmentEngine, keepgo, usageService, webhookInbox } from "./container";
import { createLoops } from "./modules/fulfilment/jobs";

const AFTER_ERROR_MS = 30_000;

/**
 * The background work of the shop, inside the website's own process: buys eSIMs
 * for paid orders, sends their emails, and keeps catalogue, usage and balance up
 * to date. Started once by instrumentation.ts.
 *
 * Safe with several copies running, as during a deploy: every purchase is taken
 * under a database lease. One that is cut off by a restart is looked up at
 * Keepgo afterwards, not repeated.
 */
export function startBackground() {
  if (!keepgo.configured) console.warn("[worker] No Keepgo credentials: only payments, webhooks and emails are handled");
  else console.info(`[worker] started; purchases are ${keepgo.purchasesEnabled ? "ON" : "off"}`);

  let stopping = false;
  for (const signal of ["SIGTERM", "SIGINT"] as const) {
    process.once(signal, () => {
      stopping = true; // Start nothing new while the website shuts down.
    });
  }

  const loops = createLoops({
    db,
    keepgo,
    engine: fulfilmentEngine,
    usage: usageService,
    delivery: deliveryMailer,
    inbox: webhookInbox,
    alerts,
    checkout: checkoutService,
  });
  for (const { name, everyMs, run } of loops) {
    const turn = async () => {
      if (stopping) return;
      let wait = everyMs;
      try {
        await run();
      } catch (error) {
        console.error(`[worker] ${name}:`, (error as Error).message);
        wait = AFTER_ERROR_MS;
      }
      setTimeout(turn, wait).unref();
    };
    void turn();
  }
}
