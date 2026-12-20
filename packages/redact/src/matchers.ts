/** Building blocks for the rules: each returns the ranges to remove from plain (escape-free) text. */
export interface Range {
  start: number;
  end: number;
}
export type Matcher = (text: string) => Range[];

/**
 * Removes the first of `valueGroups` that took part in the match, or the whole match if none did.
 * A repeat may only be unbounded at the very end of a pattern, where it consumes what it reads.
 * Anywhere else it must have a limit, or a long line of near-matches can take minutes.
 */
export function pattern(
  regex: RegExp,
  accept: (match: RegExpExecArray) => boolean = () => true,
  valueGroups: string[] = ["value"],
): Matcher {
  const flags = new Set([...regex.flags, "g", "d"]);
  const compiled = new RegExp(regex.source, [...flags].join(""));
  return (text) => {
    const ranges: Range[] = [];
    compiled.lastIndex = 0;
    for (let match = compiled.exec(text); match; match = compiled.exec(text)) {
      if (!accept(match)) continue;
      const groups = match.indices?.groups;
      const value = valueGroups.map((name) => groups?.[name]).find((range) => range !== undefined);
      const [start, end] = value ?? match.indices![0]!;
      if (end > start) ranges.push({ start, end });
    }
    return ranges;
  };
}

/**
 * Looks for `value` only in the rest of a line after `start`, e.g. for cookies after "Cookie:".
 * Each line is searched once, however often `start` appears in it, so long lines stay fast.
 */
export function afterOnLine(start: RegExp, value: Matcher, end = /\n/g): Matcher {
  const starts = new RegExp(start.source, "gi");
  return (text) => {
    const ranges: Range[] = [];
    starts.lastIndex = 0;
    for (let match = starts.exec(text); match; match = starts.exec(text)) {
      const from = starts.lastIndex;
      end.lastIndex = from;
      const to = end.exec(text)?.index ?? text.length;
      for (const range of value(text.slice(from, to))) ranges.push({ start: from + range.start, end: from + range.end });
      starts.lastIndex = Math.max(from, to);
    }
    return ranges;
  };
}

/** For a secret that is written in two quite different ways. */
export function anyOf(...matchers: Matcher[]): Matcher {
  return (text) => matchers.flatMap((match) => match(text));
}

/** Removes everything a user's own pattern matches, whatever groups it has. */
export function wholeMatch(regex: RegExp): Matcher {
  const compiled = new RegExp(regex.source, [...new Set([...regex.flags, "g"])].join(""));
  return (text) =>
    [...text.matchAll(compiled)]
      // A pattern such as `\s+` would otherwise match the blanks left by earlier rounds forever.
      .filter((match) => match[0].trim() !== "")
      .map((match) => ({ start: match.index, end: match.index + match[0].length }));
}

export function exactValues(values: string[]): Matcher {
  return (text) => {
    const ranges: Range[] = [];
    for (const value of values) {
      for (let at = text.indexOf(value); at !== -1; at = text.indexOf(value, at + value.length)) {
        ranges.push({ start: at, end: at + value.length });
      }
    }
    return ranges;
  };
}

const KEY_BEGIN = /-----BEGIN [A-Z0-9 ]{0,40}PRIVATE KEY(?: BLOCK)?-----/g;
const KEY_END = /-----END [A-Z0-9 ]{0,40}PRIVATE KEY(?: BLOCK)?-----/g;
const MAX_KEY_LENGTH = 20_000;
/** A line of key material, allowing a short prefix such as a CI timestamp. */
const KEY_LINE = /^.{0,60}?[A-Za-z0-9+/=]{30,}\s*$/;
const KEY_HEADER_LINE = /^.{0,60}?(?:Proc-Type|DEK-Info|Version|Comment): .{0,120}$/;

/**
 * Whole key blocks. Written by hand rather than as one pattern because a log full of BEGIN lines
 * with no END would make a lazy `[\s\S]*?` rescan the rest of the log for each of them.
 */
export const privateKeyBlocks: Matcher = (text) => {
  const begins = [...text.matchAll(KEY_BEGIN)];
  if (begins.length === 0) return [];
  const ends = [...text.matchAll(KEY_END)].map((match) => match.index + match[0].length);
  const ranges: Range[] = [];
  let endIndex = 0;
  begins.forEach((begin, i) => {
    const bodyStart = begin.index + begin[0].length;
    while (endIndex < ends.length && ends[endIndex]! <= bodyStart) endIndex++;
    const end = ends[endIndex];
    const nextBegin = begins[i + 1]?.index ?? Infinity;
    if (end !== undefined && end < nextBegin && end - begin.index <= MAX_KEY_LENGTH) {
      ranges.push({ start: begin.index, end });
    } else {
      ranges.push({ start: begin.index, end: endOfTruncatedKey(text, bodyStart) });
    }
  });
  return ranges;
};

/** A log can cut a key off before its END line. Take every following line that still looks like key. */
function endOfTruncatedKey(text: string, bodyStart: number): number {
  // Keys printed inside JSON keep their line breaks as a literal "\n" on the same line.
  const sameLine = /^[A-Za-z0-9+/=\\]{0,16000}/.exec(text.slice(bodyStart, bodyStart + 16_000));
  let end = bodyStart + (sameLine?.[0].length ?? 0);
  for (let line = 0; line < 200; line++) {
    if (text[end] === "\r") end++;
    if (text[end] !== "\n") break;
    const newline = text.indexOf("\n", end + 1);
    const lineEnd = newline === -1 ? text.length : newline;
    if (lineEnd - end > 400) break;
    const content = text.slice(end + 1, lineEnd);
    if (!KEY_LINE.test(content) && !KEY_HEADER_LINE.test(content)) break;
    end = lineEnd;
  }
  return end;
}
