import { MAX_CONTENT_BYTES } from "./constants.js";
import { formatBytes, pluralize } from "./format.js";

/**
 * Checks shared by the composer, the CLI and the API, so all three refuse the same input with the
 * same words.
 */
export type LogProblem = { code: "TOO_LARGE" | "EMPTY" | "BINARY_CONTENT"; message: string };

export const EMPTY_PROBLEM: LogProblem = {
  code: "EMPTY",
  message: "This log is empty. Run your command again with `2>&1` so errors are included.",
};
export const BINARY_PROBLEM: LogProblem = { code: "BINARY_CONTENT", message: "This looks like a binary file, not a log." };

const encoder = new TextEncoder();
const MAX_UNPRINTABLE_SHARE = 0.1;
const ESCAPE_SEQUENCE = /\u001b\[[0-9;:?]{0,64}[ -/]{0,4}[@-~]/g;

export function byteLength(text: string): number {
  return encoder.encode(text).length;
}

export function tooLargeProblem(bytes: number): LogProblem {
  return {
    code: "TOO_LARGE",
    message: `This log is ${formatBytes(bytes)}. Snipbin accepts up to ${formatBytes(MAX_CONTENT_BYTES)}.`,
  };
}

export function isBinary(text: string): boolean {
  if (text.includes("\u0000")) return true;
  const visible = text.replace(ESCAPE_SEQUENCE, "");
  if (visible.length === 0) return false;
  let unprintable = 0;
  for (let i = 0; i < visible.length; i++) {
    const code = visible.charCodeAt(i);
    const isControl = code < 32 && code !== 9 && code !== 10 && code !== 13;
    // U+FFFD is what a text decoder leaves behind for bytes that were never text.
    if (isControl || code === 127 || code === 0xfffd) unprintable++;
  }
  return unprintable / visible.length > MAX_UNPRINTABLE_SHARE;
}

export function isEmptyLog(text: string): boolean {
  return text.replace(ESCAPE_SEQUENCE, "").trim() === "";
}

export function findLogProblem(text: string): LogProblem | null {
  // UTF-8 never uses fewer bytes than UTF-16 code units, so this skips encoding a huge string.
  const bytes = text.length > MAX_CONTENT_BYTES * 4 ? text.length : byteLength(text);
  if (bytes > MAX_CONTENT_BYTES) return tooLargeProblem(bytes);
  if (isEmptyLog(text)) return EMPTY_PROBLEM;
  if (isBinary(text)) return BINARY_PROBLEM;
  return null;
}

export interface KeptEnd {
  text: string;
  isTrimmed: boolean;
  /** Whole lines that went. 0 when only the start of one enormous line did. */
  trimmedLines: number;
}

/**
 * Keeps the last 1 MB of a log, because errors are at the end. Cuts on a line break and says how
 * many lines went, unless the log is one enormous line.
 */
export function keepEnd(text: string, maxBytes = MAX_CONTENT_BYTES): KeptEnd {
  const bytes = encoder.encode(text);
  if (bytes.length <= maxBytes) return { text, isTrimmed: false, trimmedLines: 0 };

  const noteRoom = 80;
  let start = bytes.length - (maxBytes - noteRoom);
  const newline = bytes.indexOf(10, start);
  if (newline !== -1 && newline < bytes.length - 1) start = newline + 1;
  // Never start in the middle of a multi-byte character.
  while (start < bytes.length && (bytes[start]! & 0xc0) === 0x80) start++;

  let trimmedLines = 0;
  for (let i = 0; i < start; i++) if (bytes[i] === 10) trimmedLines++;
  const missing = trimmedLines > 0 ? `first ${pluralize(trimmedLines, "line")}` : "start of this line";
  const note = `[snipbin: ${missing} trimmed to fit 1 MB]\n`;
  return { text: note + new TextDecoder().decode(bytes.subarray(start)), isTrimmed: true, trimmedLines };
}
