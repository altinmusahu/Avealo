import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });

/** Starts PostgreSQL in a temporary folder and applies every migration, as production would. */
export default async function setup() {
  const databaseDir = mkdtempSync(join(tmpdir(), "avealo-test-db-"));
  const port = await freePort();
  const pg = new EmbeddedPostgres({
    databaseDir,
    port,
    user: "postgres",
    password: "test",
    persistent: false,
    autoRehydrateSymlinks: true,
    onLog: () => undefined,
    onError: () => undefined,
  });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("avealo_test");
  const client = pg.getPgClient("avealo_test");
  await client.connect();
  const migrations = join(process.cwd(), "prisma/migrations");
  for (const name of readdirSync(migrations).filter((entry) => !entry.includes(".")).sort()) {
    await client.query(readFileSync(join(migrations, name, "migration.sql"), "utf8"));
  }
  await client.end();
  process.env.DATABASE_URL = `postgresql://postgres:test@127.0.0.1:${port}/avealo_test`;
  return async () => {
    await pg.stop();
    rmSync(databaseDir, { recursive: true, force: true });
  };
}
