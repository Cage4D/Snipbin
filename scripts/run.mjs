import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Starts a pnpm script. On Windows pnpm is a .cmd file, which only a shell can run. */
export function start(args, { env = {}, quiet = false } = {}) {
  return spawn("pnpm", args, {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
    shell: process.platform === "win32",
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
