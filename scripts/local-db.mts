/**
 * A PostgreSQL for development on this computer:  npm run db:local
 * Keeps its data in .local-db/, applies new migrations on start, and runs until Ctrl+C.
 * .env.development.local points the website and worker at it.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import EmbeddedPostgres from "embedded-postgres";

const PORT = 54329;
const databaseDir = ".local-db";
const url = `postgresql://postgres:local@127.0.0.1:${PORT}/avealo`;

const pg = new EmbeddedPostgres({
  databaseDir,
  port: PORT,
  user: "postgres",
  password: "local",
  persistent: true,
  autoRehydrateSymlinks: true,
  onLog: () => undefined,
  onError: (error) => console.error(error),
});
const isNew = !existsSync(`${databaseDir}/PG_VERSION`);
if (isNew) await pg.initialise();
await pg.start();
if (isNew) await pg.createDatabase("avealo");
execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });
console.info(`\nLocal database ready: ${url}\nLeave this running. Ctrl+C stops it; the data stays.`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    await pg.stop();
    process.exit(0);
  });
}
setInterval(() => undefined, 2 ** 30);
