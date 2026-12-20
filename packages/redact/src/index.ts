import { colourCodesIn, stripAnsi } from "./ansi.js";
import { findCopies } from "./copies.js";
import { exactValues, wholeMatch, type Matcher, type Range } from "./matchers.js";
import { CUSTOM_RULE, KNOWN_VALUE_RULE, labelFor, MATCHING_RULES, RULES } from "./rules.js";

export { SETTING_ENDINGS } from "./checks.js";
export { stripAnsi, type StrippedText } from "./ansi.js";
export { labelFor, MANUAL_RULE, RULES, RULESET_VERSION, type RuleInfo } from "./rules.js";

export interface ScanOptions {
  /** Extra patterns to remove, on top of the built-in rules. */
  extraPatterns?: RegExp[];
  /** Exact secret values to remove wherever they appear, e.g. from environment variables. */
  knownValues?: string[];
}

/** Where a secret is. Deliberately has no copy of the secret itself, so a finding is safe to log. */
export interface Finding {
  ruleId: string;
  label: string;
  start: number;
  end: number;
}

export type RemovalCount = { ruleId: string; label: string; count: number };

export interface RedactResult {
  text: string;
  findings: Finding[];
  summary: RemovalCount[];
}

interface Candidate extends Range {
  ruleId: string;
  priority: number;
}

const MIN_KNOWN_VALUE_LENGTH = 8;
const MAX_ROUNDS = 5;
const MARKER = /\[REDACTED:([a-z-]{1,40})\]/g;

export function marker(ruleId: string): string {
  return `[REDACTED:${ruleId}]`;
}

/**
 * Splits text around the markers left by a removal. Only known rule ids count, so a log that
 * happens to contain "[REDACTED:something]" is shown as written.
 */
export function splitMarkers(text: string): (string | { ruleId: string; label: string })[] {
  const parts: (string | { ruleId: string; label: string })[] = [];
  let from = 0;
  for (const match of text.matchAll(MARKER)) {
    const label = labelFor(match[1]!);
    if (!label) continue;
    if (match.index > from) parts.push(text.slice(from, match.index));
    parts.push({ ruleId: match[1]!, label });
    from = match.index + match[0].length;
  }
  if (from < text.length) parts.push(text.slice(from));
  return parts;
}

/** Counts the markers in cleaned text: what was really removed from it, wherever that happened. */
export function countMarkers(...texts: string[]): RemovalCount[] {
  return summarize(texts.flatMap(splitMarkers).filter((part) => typeof part !== "string"));
}

/** What one run removed: the markers in its result, without the ones that were there before. */
export function countNewMarkers(before: string[], after: string[]): RemovalCount[] {
  const old = new Map(countMarkers(...before).map(({ ruleId, count }) => [ruleId, count]));
  return countMarkers(...after)
    .map((item) => ({ ...item, count: item.count - (old.get(item.ruleId) ?? 0) }))
    .filter(({ count }) => count > 0);
}

export function scan(text: string, options: ScanOptions = {}): Finding[] {
  const { plain, offsets } = stripAnsi(text);
  const matchers = matchersFor(options);
  const hasEscapes = plain.length !== text.length;

  let remaining = blankOut(plain, markerRanges(plain));
  const found: (Range & { ruleId: string })[] = [];
  // Removing one secret can leave a neighbour that now stands alone, so repeat until nothing is
  // left. This is what makes scan(redact(text).text) always empty. Ordinary logs need two rounds.
  for (let round = 1; ; round++) {
    const candidates = matchAll(remaining, matchers);
    if (hasEscapes) {
      // Second look with every escape code treated as a gap: in `error<reset>AKIA…` the key would
      // otherwise look like the end of the word before it.
      candidates.push(...matchWithGaps(remaining, offsets, matchers));
    }
    if (candidates.length === 0) break;
    // Text built to give up one match per round would take minutes. Past the limit, take the whole
    // line around each match: removing too much is safe, and nothing is left there to match again.
    const merged = mergeOverlaps(round < MAX_ROUNDS ? candidates : candidates.map((c) => widenToLine(remaining, c)));
    const secrets = merged
      // What you name yourself, with --also or a variable, is already looked for everywhere.
      .filter(({ ruleId }) => ruleId !== CUSTOM_RULE.id && ruleId !== KNOWN_VALUE_RULE.id)
      .map(({ ruleId, start, end }) => ({ ruleId, value: remaining.slice(start, end) }));
    remaining = blankOut(remaining, merged);
    const copies = findCopies(remaining, secrets);
    remaining = blankOut(remaining, copies);
    found.push(...merged, ...copies);
  }

  return found
    .sort((a, b) => a.start - b.start)
    .map(({ ruleId, start, end }) => ({
      ruleId,
      label: labelFor(ruleId)!,
      start: offsets[start]!,
      // One past the last matched character, so a colour reset right after the secret is kept.
      end: offsets[end - 1]! + 1,
    }));
}

export function redact(text: string, options: ScanOptions = {}): RedactResult {
  const findings = scan(text, options);
  const parts: string[] = [];
  let from = 0;
  for (const { ruleId, start, end } of findings) {
    parts.push(text.slice(from, start), marker(ruleId), colourCodesIn(text.slice(start, end)));
    from = end;
  }
  parts.push(text.slice(from));
  return { text: parts.join(""), findings, summary: summarize(findings) };
}

/** Counts per kind, in rule order so the same log always reads the same way. */
export function summarize(findings: { ruleId: string }[]): RemovalCount[] {
  const counts = new Map<string, number>();
  for (const { ruleId } of findings) counts.set(ruleId, (counts.get(ruleId) ?? 0) + 1);
  return RULES.filter((rule) => counts.has(rule.id)).map((rule) => ({
    ruleId: rule.id,
    label: rule.label,
    count: counts.get(rule.id)!,
  }));
}

type NamedMatcher = { ruleId: string; match: Matcher };

function matchersFor({ extraPatterns = [], knownValues = [] }: ScanOptions): NamedMatcher[] {
  const values = [...new Set(knownValues)].filter((value) => value.length >= MIN_KNOWN_VALUE_LENGTH);
  return [
    ...MATCHING_RULES.map(({ id, match }) => ({ ruleId: id, match })),
    ...(values.length > 0 ? [{ ruleId: KNOWN_VALUE_RULE.id, match: exactValues(values) }] : []),
    ...extraPatterns.map((regex) => ({ ruleId: CUSTOM_RULE.id, match: wholeMatch(regex) })),
  ];
}

function matchAll(text: string, matchers: NamedMatcher[]): Candidate[] {
  return matchers.flatMap(({ ruleId, match }, priority) =>
    match(text).map((range) => ({ ...range, ruleId, priority })),
  );
}

function matchWithGaps(plain: string, offsets: Uint32Array, matchers: NamedMatcher[]): Candidate[] {
  const pieces: string[] = [];
  const back: number[] = []; // position with gaps → position in `plain`
  let from = 0;
  for (let i = 1; i < plain.length; i++) {
    if (offsets[i]! - offsets[i - 1]! > 1) {
      pieces.push(plain.slice(from, i), "\n");
      for (; from < i; from++) back.push(from);
      back.push(i);
    }
  }
  pieces.push(plain.slice(from));
  for (; from <= plain.length; from++) back.push(from);
  return matchAll(pieces.join(""), matchers).map((candidate) => ({
    ...candidate,
    start: back[candidate.start]!,
    end: back[candidate.end - 1]! + 1,
  }));
}

function markerRanges(text: string): Range[] {
  return [...text.matchAll(MARKER)]
    .filter((match) => labelFor(match[1]!))
    .map((match) => ({ start: match.index, end: match.index + match[0].length }));
}

/** Replaces ranges with line breaks, which no rule's value can contain, keeping every position the same. */
function blankOut(text: string, ranges: Range[]): string {
  if (ranges.length === 0) return text;
  const parts: string[] = [];
  let from = 0;
  for (const { start, end } of ranges) {
    parts.push(text.slice(from, start), "\n".repeat(end - start));
    from = end;
  }
  parts.push(text.slice(from));
  return parts.join("");
}

function widenToLine(text: string, candidate: Candidate): Candidate {
  const newline = text.indexOf("\n", candidate.end);
  return {
    ...candidate,
    start: text.lastIndexOf("\n", candidate.start) + 1,
    end: newline === -1 ? text.length : newline,
  };
}

/**
 * Joins overlapping matches into one range, so no part of either is left behind. The longest match
 * names the result; on a tie, the more specific rule (earlier in the list) does.
 */
function mergeOverlaps(candidates: Candidate[]): Candidate[] {
  const sorted = [...candidates].sort((a, b) => a.start - b.start || b.end - a.end || a.priority - b.priority);
  const merged: (Candidate & { longest: number })[] = [];
  for (const candidate of sorted) {
    const length = candidate.end - candidate.start;
    const last = merged.at(-1);
    if (!last || candidate.start >= last.end) {
      merged.push({ ...candidate, longest: length });
      continue;
    }
    last.end = Math.max(last.end, candidate.end);
    if (length > last.longest || (length === last.longest && candidate.priority < last.priority)) {
      last.ruleId = candidate.ruleId;
      last.priority = candidate.priority;
      last.longest = length;
    }
  }
  return merged;
}
