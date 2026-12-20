import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startPostgres } from "../../../scripts/postgres.mjs";

/** A throwaway Postgres for the whole run, so tests never touch a real database. */
export default async function setup() {
  const dataDir = mkdtempSync(join(tmpdir(), "snipbin-test-"));
  const database = await startPostgres({ dataDir, persistent: false });
  process.env.DATABASE_URL = database.url;
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    cwd: join(import.meta.dirname, ".."),
    shell: process.platform === "win32",
  });
  return async () => {
    await database.stop();
    rmSync(dataDir, { recursive: true, force: true });
  };
}
