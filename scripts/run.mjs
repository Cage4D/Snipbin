import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const isWindows = process.platform === "win32";

/**
 * Starts a pnpm script. On Windows pnpm is a .cmd file, which only a shell can run. With `group`,
 * the script and everything it starts can be stopped together: see stopGroup.
 */
export function start(args, { env = {}, quiet = false, group = false } = {}) {
  return spawn("pnpm", args, {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
    shell: isWindows,
    detached: group && !isWindows,
  });
}

/**
 * Stops a script and waits for it to go. pnpm doesn't pass a stop signal on to the server it
 * started, so signalling pnpm alone would leave the server running and its port taken.
 */
export function stopGroup(child) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    child.once("exit", resolve);
    if (isWindows) spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
    else process.kill(-child.pid, "SIGTERM");
  });
}

/** Runs a pnpm script to the end. Its output is only shown if it fails. */
export function run(args, env) {
  return new Promise((resolve, reject) => {
    const child = start(args, { env, quiet: true });
    const output = [];
    child.stdout.on("data", (chunk) => output.push(chunk));
    child.stderr.on("data", (chunk) => output.push(chunk));
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) return resolve();
      process.stderr.write(Buffer.concat(output));
      reject(new Error(`"pnpm ${args.join(" ")}" failed`));
    });
  });
}
