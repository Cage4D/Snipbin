import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

/**
 * A real Postgres from an npm package, so running Snipbin needs nothing but Node and pnpm.
 * Data lives in `dataDir` and survives restarts unless `persistent` is false.
 */
export async function startPostgres({ dataDir, port, persistent = true }) {
  mkdirSync(dataDir, { recursive: true });
  const postgres = new EmbeddedPostgres({
    databaseDir: join(dataDir, "postgres"),
    user: "snipbin",
    password: localPassword(join(dataDir, "postgres-password")),
    port: port ?? (await freePort()),
    persistent,
    // The same encoding and sort order everywhere, whatever the computer's language.
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    // Postgres refuses to run as root, which is the normal user in many cloud workspaces.
    createPostgresUser: process.getuid?.() === 0,
    onLog: () => {},
    onError: () => {},
  });
  const isNew = !existsSync(join(dataDir, "postgres", "PG_VERSION"));
  if (isNew) await postgres.initialise();
  await postgres.start();
  if (isNew) await postgres.createDatabase("snipbin");

  const { user, password, port: usedPort } = postgres.options;
  const url = new URL(`postgresql://localhost:${usedPort}/snipbin`);
  url.username = user;
  url.password = password;
  return { url: url.toString(), stop: () => postgres.stop() };
}

/** Made up on first run and kept outside git, so no password is ever in the repository. */
function localPassword(file) {
  if (!existsSync(file)) writeFileSync(file, randomBytes(18).toString("hex"), { mode: 0o600 });
  return readFileSync(file, "utf8").trim();
}

export function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}
