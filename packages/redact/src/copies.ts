import type { Range } from "./matchers.js";

/** How much of a value is compared when looking it up. Longer values are told apart well before this. */
const ANCHOR = 8;
const MAX_KEY = 64;
const HASH_SIZE = 1 << 16;

export interface Secret {
  ruleId: string;
  value: string;
}

/**
 * Every place one of `secrets` appears in `text`. A program often prints a key twice, and the second
 * time there may be nothing beside it that gives it away.
 *
 * One pass over the text, however many secrets there are. Searching for each in turn would take
 * minutes on a log with thousands of them. A rolling hash of the last 8 characters skips nearly every
 * position, and the rest are looked up in a map.
 */
export function findCopies(text: string, secrets: Secret[]): (Range & { ruleId: string })[] {
  const { known, keyLengths, maxLength, hashes } = index(secrets);
  if (known.size === 0) return [];
  const found: (Range & { ruleId: string })[] = [];
  const outgoing = Math.imul(1, 31 ** (ANCHOR - 1));
  let hash = 0;
  let free = 0; // where the last copy ended
  for (let end = 1; end <= text.length; end++) {
    if (end > ANCHOR) hash = (hash - Math.imul(text.charCodeAt(end - ANCHOR - 1), outgoing)) | 0;
    hash = (Math.imul(hash, 31) + text.charCodeAt(end - 1)) | 0;
    const start = end - ANCHOR;
    if (start < free || hashes[slot(hash)] === 0) continue;
    const lengths = keyLengths.get(text.slice(start, end));
    const length = lengths?.find((length) => known.has(text.slice(start, start + length)));
    if (length === undefined) continue;
    const key = text.slice(start, start + length);
    free = length < MAX_KEY ? start + length : endOfLongCopy(text, start, maxLength.get(key)!);
    found.push({ start, end: free, ruleId: known.get(key)! });
  }
  return found;
}

function index(secrets: Secret[]) {
  const known = new Map<string, string>();
  const keyLengths = new Map<string, number[]>();
  const maxLength = new Map<string, number>();
  const hashes = new Uint8Array(HASH_SIZE);
  for (const { ruleId, value } of secrets) {
    if (!looksGenerated(value)) continue;
    const key = value.slice(0, MAX_KEY);
    maxLength.set(key, Math.max(maxLength.get(key) ?? 0, value.length));
    if (known.has(key)) continue;
    known.set(key, ruleId);
    const anchor = value.slice(0, ANCHOR);
    const lengths = keyLengths.get(anchor) ?? [];
    if (!lengths.includes(key.length)) keyLengths.set(anchor, [...lengths, key.length].sort((a, b) => b - a));
    let hash = 0;
    for (const char of anchor.split("")) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0;
    hashes[slot(hash)] = 1;
  }
  return { known, keyLengths, maxLength, hashes };
}

const slot = (hash: number) => (hash ^ (hash >>> 16)) & (HASH_SIZE - 1);

/** 64 characters of a key are never a coincidence, so take the rest of the word instead of comparing it. */
function endOfLongCopy(text: string, start: number, maxLength: number): number {
  let end = start + MAX_KEY;
  while (end < start + maxLength && end < text.length && !/[\s"'<>,;]/.test(text[end]!)) end++;
  return end;
}

/** A word, a number, or a word with a number after it, such as "postgres16". */
const ORDINARY_PART = /^(?:[A-Z]?[a-z]{2,}\d*|[A-Z]{2,}\d*|\d+)$/;

/**
 * True for values no person would type or name something. A weak password such as "postgres16" may be
 * all over a log as the name of something else, so only the place where it was used is removed.
 */
export function looksGenerated(value: string): boolean {
  if (value.length < ANCHOR || /\s/.test(value) || !/\d/.test(value)) return false;
  const parts = value.replace(/([a-z])(?=[A-Z])/g, "$1 ").split(/[^A-Za-z0-9]+/);
  const mixed = parts.filter((part) => !ORDINARY_PART.test(part));
  return mixed.reduce((total, part) => total + part.length, 0) >= ANCHOR;
}
