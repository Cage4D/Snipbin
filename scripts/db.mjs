/** `pnpm db:migrate` and `pnpm db:seed`, against DATABASE_URL or the built-in Postgres. */
import { join } from "node:path";
import { startPostgres } from "./postgres.mjs";
import { root, run } from "./run.mjs";

const command = process.argv[2];
const database = process.env.DATABASE_URL ? undefined : await startPostgres({ dataDir: join(root, ".data") });
const env = { DATABASE_URL: process.env.DATABASE_URL ?? database.url };
try {
  if (command === "seed") {
    await run(["build:packages"]);
    await run(["--filter", "@snipbin/api", "build"]);
  }
  await run(["--filter", "@snipbin/api", command], env);
  console.log(`${command}: done`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await database?.stop();
}
