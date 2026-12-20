/**
 * Coloured output can put an escape code in the middle of a secret, so rules run on the text with
 * escape codes taken out. The offset map turns a match back into a range of the original text.
 */
export interface StrippedText {
  plain: string;
  /** offsets[i] is where plain[i] sits in the original; the last entry is the original length. */
  offsets: Uint32Array;
}

/** The last letters of cursor, erase, colour and mode codes. Any other letter means a broken code. */
const CSI_FINAL = new Set([..."@ABCDEFGHJKLMPSTXZ`abcdefhlmnqrstu"].map((char) => char.charCodeAt(0)));
const ESC = 0x1b;
const BEL = 0x07;

/** Length of the escape sequence starting at `start`, always at least 1. */
function escapeLength(text: string, start: number): number {
  const next = text.charCodeAt(start + 1);
  if (next === 0x5b /* [ */) {
    let i = start + 2;
    // A real CSI sequence is short. The bound stops a broken one from hiding the text after it.
    const limit = Math.min(text.length, start + 80);
    while (i < limit) {
      const code = text.charCodeAt(i);
      if (CSI_FINAL.has(code)) return i - start + 1;
      if (code < 0x20 || code > 0x3f) break;
      i++;
    }
    return 2;
  }
  // OSC, DCS, PM and APC carry free text (window titles, link targets). Only the two-character
  // opener is skipped: the payload stays in the plain text so a secret inside it is still found.
  if (next === 0x5d || next === 0x50 || next === 0x5e || next === 0x5f || next === 0x5c) return 2;
  if (next >= 0x20 && next <= 0x2f) return Math.min(3, text.length - start);
  if (next >= 0x30 && next <= 0x7e) return 2;
  return 1;
}

export function stripAnsi(text: string): StrippedText {
  const offsets = new Uint32Array(text.length + 1);
  const parts: string[] = [];
  let length = 0;
  let runStart = 0;
  let i = 0;
  while (i < text.length) {
    const code = text.charCodeAt(i);
    if (code === ESC || code === BEL) {
      if (i > runStart) parts.push(text.slice(runStart, i));
      i += code === ESC ? escapeLength(text, i) : 1;
      runStart = i;
    } else {
      offsets[length++] = i++;
    }
  }
  parts.push(text.slice(runStart));
  offsets[length] = text.length;
  return { plain: parts.join(""), offsets: offsets.subarray(0, length + 1) };
}

/** The colour codes in a piece of text. Kept when a secret is removed so later lines keep their colour. */
export function colourCodesIn(text: string): string {
  return (text.match(/\u001b\[[0-9;:]{0,64}m/g) ?? []).join("");
}
