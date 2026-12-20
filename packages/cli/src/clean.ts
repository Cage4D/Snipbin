import { redact, type ScanOptions } from "@snipbin/redact";
import { normalizeLog } from "@snipbin/shared";

/** The log as it will be uploaded: no secrets, and tidied the same way the website does it. */
export function cleanLog(log: string, rules: ScanOptions): string {
  // Checked on both sides of tidying: dropping a cursor code can join a key back together, or join
  // it to the word before it, where it no longer looks like a key.
  return redact(normalizeLog(redact(log, rules).text), rules).text;
}
