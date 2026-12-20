/**
 * Starts all of Snipbin: Postgres, the API and the web app. This is the one command in the README.
 * Set DATABASE_URL to use your own Postgres instead of the built-in one.
 */
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { join } from "node:path";
import { startPostgres } from "./postgres.mjs";
import { root, run, start, stopGroup } from "./run.mjs";

const isDev = process.argv.includes("--dev");
const webPort = Number(process.env.PORT ?? 3000);
const apiPort = Number(process.env.API_PORT ?? 4000);
const publicUrl = process.env.PUBLIC_URL ?? `http://localhost:${webPort}`;

const children = [];
let database;
let isStopping = false;

async function stop(code = 0) {
  if (isStopping) return;
  isStopping = true;
  const tooLong = new Promise((resolve) => setTimeout(resolve, 5000));
  await Promise.race([Promise.all(children.map(stopGroup)), tooLong]);
  await database?.stop().catch(() => {});
  process.exit(code);
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());

async function step(label, work) {
  const started = Date.now();
  process.stdout.write(`  ${label}…`);
  const result = await work();
  console.log(` done (${((Date.now() - started) / 1000).toFixed(1)} s)`);
  return result;
}

function checkPort(port, variable) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", () =>
      reject(new Error(`Port ${port} is already in use. Free it, or pick another with ${variable}=<port> pnpm start`)),
    );
    server.listen(port, () => server.close(resolve));
  });
}

async function waitForApi() {
  for (let attempt = 0; attempt < 120; attempt++) {
    const ok = await fetch(`http://localhost:${apiPort}/api/health`).then((response) => response.ok, () => false);
    if (ok) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("The API didn't start within 30 seconds");
}

function keepRunning(args, env) {
  const child = start(args, { env, group: true });
  child.on("exit", (code) => {
    if (isStopping) return;
    console.error(`"pnpm ${args.join(" ")}" stopped`);
    void stop(code ?? 1);
  });
  children.push(child);
}

try {
  console.log("Starting Snipbin");
  await checkPort(webPort, "PORT");
  await checkPort(apiPort, "API_PORT");

  if (!process.env.DATABASE_URL) {
    database = await step("Starting Postgres", () => startPostgres({ dataDir: process.env.DATA_DIR ?? join(root, ".data") }));
  }
  const apiUrl = `http://localhost:${apiPort}`;
  const env = {
    DATABASE_URL: process.env.DATABASE_URL ?? database.url,
    PUBLIC_URL: publicUrl,
    API_URL: apiUrl,
    INTERNAL_API_KEY: process.env.INTERNAL_API_KEY ?? randomBytes(24).toString("hex"),
  };

  await step("Building the shared packages", () => run(["build:packages"]));
  await step("Building the API and the command", () =>
    Promise.all([run(["--filter", "@snipbin/api", "build"]), run(["--filter", "snipbin", "build"])]),
  );
  await step("Setting up the database", async () => {
    await run(["--filter", "@snipbin/api", "migrate"], env);
    await run(["--filter", "@snipbin/api", "seed"], env);
  });
  if (!isDev) await step("Building the web app", () => run(["--filter", "@snipbin/web", "build"], env));

  if (isDev) {
    keepRunning(["--filter", "@snipbin/api", "dev"], env);
    keepRunning(["--filter", "@snipbin/api", "start:watch"], { ...env, PORT: String(apiPort) });
  } else {
    keepRunning(["--filter", "@snipbin/api", "start"], { ...env, PORT: String(apiPort) });
  }
  await step("Waiting for the API", waitForApi);
  keepRunning(["--filter", "@snipbin/web", isDev ? "dev" : "start"], { ...env, PORT: String(webPort) });
  console.log(`\n  Snipbin is at ${publicUrl}\n  Press Ctrl+C to stop.\n`);
} catch (error) {
  console.error(`\n${error.message}`);
  await stop(1);
}
