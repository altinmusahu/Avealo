/** Runs once when the Next.js server starts: refuse to boot with a bad configuration. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
