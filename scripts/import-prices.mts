/**
 * Fills the catalogue from a Keepgo price list (CSV), at cost plus the shop's
 * markup:  npm run catalogue:import -- path/to/keepgo-prices.csv
 * The worker's hourly sync does the same from Keepgo itself; this is for
 * showing the shop before the worker has run.
 */
import "@/server/load-env";
import { readFileSync } from "node:fs";
import { db } from "@/lib/db";
import { importBundles } from "@/server/modules/catalogue/import";
import { readPriceList } from "@/server/modules/catalogue/price-list";

const file = process.argv[2];
if (!file) {
  console.error("Usage: npm run catalogue:import -- <price-list.csv>");
  process.exit(1);
}
const result = await importBundles(db, readPriceList(readFileSync(file, "utf8")), { complete: true });
console.info(result);
await db.$disconnect();
