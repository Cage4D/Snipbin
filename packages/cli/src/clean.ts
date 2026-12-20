import { runInNewContext } from "node:vm";
import { redact, type ScanOptions } from "@snipbin/redact";
import { normalizeLog } from "@snipbin/shared";
import { PATTERN_TIME_LIMIT_MS, PATTERN_TIME_PER_MB_MS } from "./config.js";
import { CliError, EXIT } from "./errors.js";

/** The log as it will be uploaded: no secrets, and tidied the same way the website does it. */
export function cleanLog(log: string, rules: ScanOptions): string {
  // Checked on both sides of tidying: dropping a cursor code can join a key back together, or join
  // it to the word before it, where it no longer looks like a key.
  const work = () => redact(normalizeLog(redact(log, rules).text), rules).text;
  return rules.extraPatterns?.length ? withTimeLimit(work, log.length) : work();
}

/**
 * A pattern passed with --also can take longer than anyone will wait. Nothing can interrupt a running
 * pattern from the same thread except Node's own limit on scripts, so run it through one.
 */
function withTimeLimit<T>(work: () => T, characters: number): T {
  const timeout = PATTERN_TIME_LIMIT_MS + Math.ceil(characters / 1_000_000) * PATTERN_TIME_PER_MB_MS;
  try {
    return runInNewContext("work()", { work }, { timeout }) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ERR_SCRIPT_EXECUTION_TIMEOUT") throw error;
    throw new CliError(EXIT.usage, "A pattern passed with --also took too long on this log, so nothing was sent. Try a simpler one.");
  }
}
