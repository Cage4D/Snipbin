import { stripAnsi, type Finding } from "@snipbin/redact";
import { normalizeLog } from "@snipbin/shared";

/**
 * The editor shows plain text but remembers the colour codes around it, so a pasted log keeps its
 * colours all the way to the shared page. `source` is the log with its codes; `plain` is what the
 * text box holds; `offsets[i]` is where plain[i] sits in source.
 */
export interface EditorText {
  source: string;
  plain: string;
  offsets: Uint32Array;
}

export function toEditorText(raw: string): EditorText {
  return fromSource(normalizeLog(raw));
}

function fromSource(source: string): EditorText {
  return { source, ...stripAnsi(source) };
}

export interface Edit {
  text: EditorText;
  /** The part of the old source that was replaced, and how much longer the source became. */
  from: number;
  to: number;
  shift: number;
}

const SGR = /\u001b\[[0-9;:]*m/g;

/** Replaces plain[start, end) and leaves every colour code outside it alone. */
export function replaceRange(current: EditorText, start: number, end: number, replacement: string): Edit {
  const isWholeText = start === 0 && end === current.plain.length;
  const from = isWholeText ? 0 : current.offsets[start]!;
  const to = isWholeText ? current.source.length : end > start ? current.offsets[end - 1]! + 1 : from;
  // Codes inside the replaced part still apply to what follows it, unless nothing does.
  const codes = isWholeText ? "" : (current.source.slice(from, to).match(SGR) ?? []).join("");
  const inserted = normalizeLog(replacement) + codes;
  return {
    text: fromSource(current.source.slice(0, from) + inserted + current.source.slice(to)),
    from,
    to,
    shift: inserted.length - (to - from),
  };
}

/** Works out which part of the text box changed, then makes the same change to the source. */
export function applyTyping(current: EditorText, nextPlain: string): Edit {
  const { plain } = current;
  const shortest = Math.min(plain.length, nextPlain.length);
  let start = 0;
  while (start < shortest && plain[start] === nextPlain[start]) start++;
  let tail = 0;
  while (tail < shortest - start && plain[plain.length - 1 - tail] === nextPlain[nextPlain.length - 1 - tail]) tail++;
  return replaceRange(current, start, plain.length - tail, nextPlain.slice(start, nextPlain.length - tail));
}

/** Keeps highlights in place while the next check runs. Ones that were edited go until it answers. */
export function shiftFindings(findings: Finding[], { from, to, shift }: Edit): Finding[] {
  return findings.flatMap((finding) => {
    if (finding.end <= from) return [finding];
    if (finding.start >= to) return [{ ...finding, start: finding.start + shift, end: finding.end + shift }];
    return [];
  });
}

const MIN_REPEAT_LENGTH = 4;

/**
 * Replaces the selected text with a marker. The same text elsewhere in the log is just as private,
 * so every copy goes too, unless the selection is so short that it would match by accident.
 */
export function removeSelection(current: EditorText, start: number, end: number, replacement: string): EditorText {
  const selected = current.plain.slice(start, end);
  const places: number[] = [];
  if (selected.trim().length >= MIN_REPEAT_LENGTH) {
    for (let at = current.plain.indexOf(selected); at !== -1; at = current.plain.indexOf(selected, at + selected.length)) {
      places.push(at);
    }
  }
  // Overlapping copies can step over the one that was selected.
  if (!places.includes(start)) places.splice(0, places.length, start);
  // Last first, so earlier positions stay true.
  return places.reduceRight((text, at) => replaceRange(text, at, at + selected.length, replacement).text, current);
}
