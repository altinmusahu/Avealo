/** Runs once when the web server starts: reports wrong Keepgo settings by name, never by value. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { readKeepgoConfig } = await import("@/server/modules/keepgo/env");
  const { config, problem } = readKeepgoConfig();
  if (problem) console.error(`Keepgo settings are wrong, so nothing can be sold: ${problem}`);
  else if (!config.apiKey) console.warn("Keepgo isn’t configured (KEEPGO_API_KEY, KEEPGO_ACCESS_TOKEN), so nothing can be sold");
  else if (!config.purchasesEnabled) console.warn("Keepgo purchases are off (KEEPGO_PURCHASES_ENABLED), so checkout is closed");
}
