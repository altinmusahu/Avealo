/**
 * The background worker: buys eSIMs for paid orders, sends their emails and
 * keeps catalogue, usage and balance up to date. Runs as its own service next
 * to the website (`npm run worker`), against the same database.
 */
import "./load-env";
import { db } from "@/lib/db";
import { alerts, checkoutService, deliveryMailer, fulfilmentEngine, keepgo, keepgoProblem, usageService, webhookInbox } from "./container";
import { createLoops } from "./modules/fulfilment/jobs";

if (keepgoProblem) {
  console.error(`[worker] Keepgo settings: ${keepgoProblem}`);
  process.exit(1);
}
if (!keepgo.configured) console.warn("[worker] No Keepgo credentials: only payments, webhooks and emails are handled");
else console.info(`[worker] started; purchases are ${keepgo.purchasesEnabled ? "ON" : "off"}`);

const stop = new AbortController();
const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    if (stop.signal.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      stop.signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    stop.signal.addEventListener("abort", done);
  });

const loops = createLoops({
  db,
  keepgo,
  engine: fulfilmentEngine,
  usage: usageService,
  delivery: deliveryMailer,
  inbox: webhookInbox,
  alerts,
  checkout: checkoutService,
}).map(async ({ name, everyMs, run }) => {
  while (!stop.signal.aborted) {
    try {
      await run();
      await pause(everyMs);
    } catch (error) {
      console.error(`[worker] ${name}:`, (error as Error).message);
      await pause(30_000);
    }
  }
});

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, () => {
    // Let a purchase that is under way finish; anything cut off is looked up at Keepgo on the next start.
    console.info("[worker] stopping");
    stop.abort();
  });
}

await Promise.all(loops);
await db.$disconnect();
process.exit(0);
